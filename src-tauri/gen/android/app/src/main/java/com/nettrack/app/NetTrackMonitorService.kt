package com.nettrack.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class NetTrackMonitorService : Service() {

  companion object {
    const val CHANNEL_MONITOR_ID = "nettrack_monitor"
    const val CHANNEL_ALERTS_ID = "nettrack_alerts"
    const val NOTIF_MONITOR_ID = 1001
    const val NOTIF_ALERT_ID = 1002

    @Volatile
    var isRunning: Boolean = false
      private set

    fun start(context: Context) {
      val intent = Intent(context, NetTrackMonitorService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, NetTrackMonitorService::class.java))
    }

    fun ensureChannels(context: Context) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val monitorChannel = NotificationChannel(
          CHANNEL_MONITOR_ID,
          "Live Telemetry Monitor",
          NotificationManager.IMPORTANCE_LOW
        ).apply {
          description = "Shows live download/upload speed and today's usage in the notification panel"
          setShowBadge(false)
        }
        val alertsChannel = NotificationChannel(
          CHANNEL_ALERTS_ID,
          "Data Quota Alerts",
          NotificationManager.IMPORTANCE_HIGH
        ).apply {
          description = "Alerts when monthly bandwidth reaches your warning threshold"
        }
        nm.createNotificationChannel(monitorChannel)
        nm.createNotificationChannel(alertsChannel)
      }
    }

    private fun buildMonitorNotification(
      context: Context,
      title: String,
      summary: String,
      expanded: String
    ): Notification {
      val launchIntent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
      val pi = PendingIntent.getActivity(
        context,
        0,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )

      return NotificationCompat.Builder(context, CHANNEL_MONITOR_ID)
        .setSmallIcon(R.mipmap.ic_launcher)
        .setContentTitle(title)
        .setContentText(summary)
        .setStyle(NotificationCompat.BigTextStyle().bigText(expanded))
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setSilent(true)
        .setCategory(NotificationCompat.CATEGORY_SERVICE)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setContentIntent(pi)
        .build()
    }

    fun updateTelemetry(context: Context, title: String, summary: String, expanded: String) {
      if (!isRunning) return
      ensureChannels(context)
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      nm.notify(NOTIF_MONITOR_ID, buildMonitorNotification(context, title, summary, expanded))
    }

    fun showQuotaAlert(context: Context, title: String, body: String) {
      ensureChannels(context)
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val launchIntent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
      val pi = PendingIntent.getActivity(
        context,
        1,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      val notification = NotificationCompat.Builder(context, CHANNEL_ALERTS_ID)
        .setSmallIcon(R.mipmap.ic_launcher)
        .setContentTitle(title)
        .setContentText(body)
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setAutoCancel(true)
        .setContentIntent(pi)
        .build()
      nm.notify(NOTIF_ALERT_ID, notification)
    }
  }

  override fun onCreate() {
    super.onCreate()
    ensureChannels(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    isRunning = true
    val notification = buildMonitorNotification(
      this,
      "NetTrack Active",
      "Monitoring live network telemetry",
      "Monitoring live download/upload speed and per-app bandwidth usage."
    )

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        NOTIF_MONITOR_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
      )
    } else {
      startForeground(NOTIF_MONITOR_ID, notification)
    }

    return START_STICKY
  }

  override fun onDestroy() {
    isRunning = false
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
