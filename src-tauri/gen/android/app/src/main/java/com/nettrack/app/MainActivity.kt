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
  private var lastNightMask: Int = Configuration.UI_MODE_NIGHT_UNDEFINED

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (BuildConfig.DEBUG) {
      WebView.setWebContentsDebuggingEnabled(true)
    }

    lastNightMask = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    NetTrackBridge.registerActivity(this)
    NetTrackBridge.reapplySystemBars(this)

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
    NetTrackBridge.reapplySystemBars(this)
    val prefs = getSharedPreferences("nettrack_prefs", MODE_PRIVATE)
    if (prefs.getBoolean("bg_service_enabled", true) && !NetTrackBridge.isBackgroundServiceRunning(this)) {
      NetTrackMonitorService.start(this)
    }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      NetTrackBridge.reapplySystemBars(this)
    }
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    val newNightMask = newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK
    if (newNightMask == lastNightMask) {
      NetTrackBridge.reapplySystemBars(this)
    } else {
      lastNightMask = newNightMask
      if (!NetTrackBridge.hasAppTheme()) {
        NetTrackBridge.reapplySystemBars(this)
      }
    }
  }

  override fun onDestroy() {
    NetTrackBridge.unregisterActivity(this)
    super.onDestroy()
  }
}
