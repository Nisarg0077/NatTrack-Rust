package com.nettrack.app

import android.Manifest
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (BuildConfig.DEBUG) {
      WebView.setWebContentsDebuggingEnabled(true)
    }

    val isNight = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
      Configuration.UI_MODE_NIGHT_YES
    NetTrackBridge.setSystemBarsAppearance(this, isNight)

    // Request notification permission on Android 13+ so live telemetry notification & alerts work
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
        != PackageManager.PERMISSION_GRANTED
      ) {
        ActivityCompat.requestPermissions(
          this,
          arrayOf(Manifest.permission.POST_NOTIFICATIONS),
          2001
        )
      }
    }

    // Start foreground monitoring service unless explicitly disabled in settings
    val prefs = getSharedPreferences("nettrack_prefs", MODE_PRIVATE)
    if (prefs.getBoolean("bg_service_enabled", true)) {
      NetTrackMonitorService.start(this)
    }
  }

  override fun onResume() {
    super.onResume()
    val prefs = getSharedPreferences("nettrack_prefs", MODE_PRIVATE)
    if (prefs.getBoolean("bg_service_enabled", true) && !NetTrackBridge.isBackgroundServiceRunning(this)) {
      NetTrackMonitorService.start(this)
    }
  }
}
