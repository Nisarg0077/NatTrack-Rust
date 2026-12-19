package com.nettrack.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
      val prefs = context.getSharedPreferences("nettrack_prefs", Context.MODE_PRIVATE)
      if (prefs.getBoolean("start_at_boot", false)) {
        NetTrackMonitorService.start(context)
      }
    }
  }
}
