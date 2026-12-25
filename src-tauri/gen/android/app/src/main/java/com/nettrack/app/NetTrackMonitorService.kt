package com.nettrack.app

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.TrafficStats
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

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

  private var scheduler: ScheduledExecutorService? = null
  private var lastRxBytes: Long = -1L
  private var lastTxBytes: Long = -1L
  private var lastTickMs: Long = 0L
  private var tickCounter: Int = 0
  private var cachedTodayBytes: Long = 0L
  private var cachedTopApp: String = ""

  private fun formatBitsPerSec(bps: Double): String {
    return when {
      bps >= 1_000_000_000.0 -> String.format(Locale.US, "%.1f Gbps", bps / 1_000_000_000.0)
      bps >= 1_000_000.0 -> String.format(Locale.US, "%.1f Mbps", bps / 1_000_000.0)
      bps >= 1_000.0 -> String.format(Locale.US, "%.1f Kbps", bps / 1_000.0)
      else -> String.format(Locale.US, "%.0f bps", bps)
    }
  }

  private fun formatBytes(bytes: Long): String {
    val b = bytes.toDouble()
    return when {
      bytes >= 1024L * 1024L * 1024L -> String.format(Locale.US, "%.2f GB", b / (1024.0 * 1024.0 * 1024.0))
      bytes >= 1024L * 1024L -> String.format(Locale.US, "%.1f MB", b / (1024.0 * 1024.0))
      bytes >= 1024L -> String.format(Locale.US, "%.1f KB", b / 1024.0)
      else -> "$bytes B"
    }
  }

  private fun startTelemetryLoop() {
    if (scheduler != null) return
    lastRxBytes = TrafficStats.getTotalRxBytes().let { if (it >= 0) it else 0L }
    lastTxBytes = TrafficStats.getTotalTxBytes().let { if (it >= 0) it else 0L }
    lastTickMs = SystemClock.elapsedRealtime()

    val exec = Executors.newSingleThreadScheduledExecutor()
    exec.scheduleAtFixedRate({
      try {
        if (!isRunning) return@scheduleAtFixedRate
        val now = SystemClock.elapsedRealtime()
        val rxNow = TrafficStats.getTotalRxBytes().let { if (it >= 0) it else lastRxBytes }
        val txNow = TrafficStats.getTotalTxBytes().let { if (it >= 0) it else lastTxBytes }
        val dtSec = ((now - lastTickMs).coerceAtLeast(500L)) / 1000.0

        val rxBps: Double
        val txBps: Double
        // Reset baseline on wake-from-sleep gaps (>10s) or counter resets to avoid speed spikes
        if (dtSec > 10.0 || rxNow < lastRxBytes || txNow < lastTxBytes) {
          rxBps = 0.0
          txBps = 0.0
        } else {
          val rxDelta = (rxNow - lastRxBytes).coerceAtLeast(0L)
          val txDelta = (txNow - lastTxBytes).coerceAtLeast(0L)
          rxBps = (rxDelta * 8.0) / dtSec
          txBps = (txDelta * 8.0) / dtSec
        }

        lastRxBytes = rxNow
        lastTxBytes = txNow
        lastTickMs = now

        if (tickCounter % 5 == 0) {
          val (todayBytes, topApp) = NetTrackBridge.getTodaySummaryForNotification(this)
          if (todayBytes > 0L || topApp.isNotEmpty()) {
            cachedTodayBytes = todayBytes
            cachedTopApp = topApp
          }
        }
        tickCounter += 1

        val rxLabel = formatBitsPerSec(rxBps)
        val txLabel = formatBitsPerSec(txBps)
        val title = "↓ $rxLabel  •  ↑ $txLabel"
        val todayStr = formatBytes(cachedTodayBytes)
        val summary = if (cachedTopApp.isNotEmpty()) {
          "Today: $todayStr • Top: $cachedTopApp"
        } else if (cachedTodayBytes > 0L) {
          "Today: $todayStr"
        } else {
          "Monitoring live network telemetry"
        }
        val expanded = buildString {
          append("Download: $rxLabel  |  Upload: $txLabel")
          if (cachedTodayBytes > 0L) {
            append("\nToday's Usage: $todayStr")
          }
          if (cachedTopApp.isNotEmpty()) {
            append("\nTop App: $cachedTopApp")
          }
        }
        updateTelemetry(this, title, summary, expanded)
      } catch (_: Exception) {
      }
    }, 1, 2, TimeUnit.SECONDS)
    scheduler = exec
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

    startTelemetryLoop()
    return START_STICKY
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    super.onTaskRemoved(rootIntent)
    val prefs = getSharedPreferences("nettrack_prefs", Context.MODE_PRIVATE)
    if (!prefs.getBoolean("bg_service_enabled", true)) return

    try {
      val restartIntent = Intent(applicationContext, NetTrackMonitorService::class.java)
      val pi = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        PendingIntent.getForegroundService(
          applicationContext,
          1009,
          restartIntent,
          PendingIntent.FLAG_ONE_SHOT or PendingIntent.FLAG_IMMUTABLE
        )
      } else {
        PendingIntent.getService(
          applicationContext,
          1009,
          restartIntent,
          PendingIntent.FLAG_ONE_SHOT or PendingIntent.FLAG_IMMUTABLE
        )
      }
      val am = getSystemService(Context.ALARM_SERVICE) as AlarmManager
      am.set(
        AlarmManager.ELAPSED_REALTIME,
        SystemClock.elapsedRealtime() + 1000L,
        pi
      )
    } catch (_: Exception) {
    }
  }

  override fun onDestroy() {
    isRunning = false
    scheduler?.shutdownNow()
    scheduler = null
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
