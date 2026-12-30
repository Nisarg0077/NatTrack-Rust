package com.nettrack.app

import android.Manifest
import android.app.Activity
import android.app.AppOpsManager
import android.app.usage.NetworkStats
import android.app.usage.NetworkStatsManager
import android.app.usage.UsageStatsManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.drawable.BitmapDrawable
import android.net.ConnectivityManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.os.Process
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.view.WindowManager
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import java.io.ByteArrayOutputStream
import java.io.File
import java.lang.ref.WeakReference
import java.util.Calendar
import java.util.concurrent.ConcurrentHashMap

object NetTrackBridge {

  private const val TAG = "NetTrackBridge"
  private val iconCache = ConcurrentHashMap<String, String>()
  @Volatile private var currentActivityRef: WeakReference<Activity>? = null
  @Volatile private var lastIsDark: Boolean? = null

  @JvmStatic
  fun getAppIconBase64(context: Context, packageName: String): String {
    iconCache[packageName]?.let { return it }
    return try {
      val pm = context.packageManager
      val drawable = pm.getApplicationIcon(packageName)
      val size = 48
      val bitmap = if (drawable is BitmapDrawable && drawable.bitmap != null) {
        Bitmap.createScaledBitmap(drawable.bitmap, size, size, true)
      } else {
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        drawable.setBounds(0, 0, canvas.width, canvas.height)
        drawable.draw(canvas)
        bmp
      }
      val baos = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 85, baos)
      val encoded = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
      iconCache[packageName] = encoded
      encoded
    } catch (_: Exception) {
      ""
    }
  }

  @JvmStatic
  fun shareFile(context: Context, filePath: String, fileName: String): String {
    return try {
      val srcFile = File(filePath)
      if (!srcFile.exists()) {
        return "Report file not found on device"
      }
      val shareDir = File(context.cacheDir, "share").apply {
        if (!exists()) mkdirs()
      }
      val safeName = File(fileName.ifBlank { srcFile.name }).name
      val shareFile = File(shareDir, safeName)
      srcFile.copyTo(shareFile, overwrite = true)

      val authority = "${context.packageName}.fileprovider"
      val uri = FileProvider.getUriForFile(context, authority, shareFile)
      val mime = if (safeName.endsWith(".csv", true)) {
        "text/csv"
      } else if (safeName.endsWith(".json", true)) {
        "application/json"
      } else if (safeName.endsWith(".xlsx", true)) {
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      } else {
        "application/vnd.ms-excel"
      }
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = mime
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_SUBJECT, safeName)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(intent, "Share $safeName").apply {
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (context !is Activity) {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
      }
      context.startActivity(chooser)
      ""
    } catch (e: Exception) {
      e.message ?: "Could not open Android share sheet"
    }
  }

  @JvmStatic
  fun openDownloadsFolder(context: Context) {
    try {
      val intent = Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    } catch (e: Exception) {
      Log.w(TAG, "openDownloadsFolder failed: ${e.message}")
    }
  }

  @JvmStatic
  fun hasUsageStatsPermission(context: Context): Boolean {
    return try {
      val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        @Suppress("DEPRECATION")
        appOps.unsafeCheckOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName
        )
      } else {
        @Suppress("DEPRECATION")
        appOps.checkOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName
        )
      }
      if (mode == AppOpsManager.MODE_ALLOWED) {
        true
      } else if (mode == AppOpsManager.MODE_DEFAULT) {
        context.checkCallingOrSelfPermission(Manifest.permission.PACKAGE_USAGE_STATS) ==
          PackageManager.PERMISSION_GRANTED
      } else {
        false
      }
    } catch (e: Exception) {
      Log.w(TAG, "hasUsageStatsPermission check failed: ${e.message}")
      false
    }
  }

  @JvmStatic
  fun hasNotificationPermission(context: Context): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
          PackageManager.PERMISSION_GRANTED &&
          NotificationManagerCompat.from(context).areNotificationsEnabled()
      } else {
        NotificationManagerCompat.from(context).areNotificationsEnabled()
      }
    } catch (e: Exception) {
      Log.w(TAG, "hasNotificationPermission check failed: ${e.message}")
      false
    }
  }

  /**
   * Returns Pair(todayTotalBytes, topAppLabel) for the native background service notification.
   */
  @JvmStatic
  fun getTodaySummaryForNotification(context: Context): Pair<Long, String> {
    if (!hasUsageStatsPermission(context)) {
      return Pair(0L, "")
    }
    return try {
      val nsm = context.getSystemService(Context.NETWORK_STATS_SERVICE) as NetworkStatsManager
      val pm = context.packageManager
      val cal = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
      val startTime = cal.timeInMillis
      val endTime = System.currentTimeMillis()
      val uidMap = HashMap<Int, Long>()
      var grandTotal = 0L

      @Suppress("DEPRECATION")
      val networkTypes = intArrayOf(ConnectivityManager.TYPE_WIFI, ConnectivityManager.TYPE_MOBILE)
      for (netType in networkTypes) {
        try {
          val stats = nsm.querySummary(netType, null, startTime, endTime)
          val bucket = NetworkStats.Bucket()
          while (stats.hasNextBucket()) {
            stats.getNextBucket(bucket)
            val uid = bucket.uid
            if (uid < 0) continue
            val total = bucket.rxBytes + bucket.txBytes
            if (total <= 0) continue
            grandTotal += total
            uidMap[uid] = (uidMap[uid] ?: 0L) + total
          }
          stats.close()
        } catch (_: Exception) {
        }
      }

      var topUid = -1
      var topBytes = 0L
      for ((uid, bytes) in uidMap) {
        if (bytes > topBytes) {
          topBytes = bytes
          topUid = uid
        }
      }

      val topLabel = if (topUid >= 0) {
        val pkgName = pm.getPackagesForUid(topUid)?.firstOrNull() ?: "uid:$topUid"
        try {
          val info = pm.getApplicationInfo(pkgName, 0)
          pm.getApplicationLabel(info).toString()
        } catch (_: Exception) {
          when (topUid) {
            1000 -> "Android System"
            0 -> "Linux Kernel"
            else -> pkgName
          }
        }
      } else {
        ""
      }

      Pair(grandTotal, topLabel)
    } catch (e: Exception) {
      Log.w(TAG, "getTodaySummaryForNotification failed: ${e.message}")
      Pair(0L, "")
    }
  }

  @JvmStatic
  fun isBackgroundServiceRunning(context: Context): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
        val active = nm.activeNotifications.any { it.id == NetTrackMonitorService.NOTIF_MONITOR_ID }
        if (active) return true
      }
      val prefs = context.getSharedPreferences("nettrack_prefs", Context.MODE_PRIVATE)
      prefs.getBoolean("bg_service_enabled", true) && NetTrackMonitorService.isRunning
    } catch (_: Exception) {
      NetTrackMonitorService.isRunning
    }
  }

  @JvmStatic
  fun isIgnoringBatteryOptimizations(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
    return try {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.isIgnoringBatteryOptimizations(context.packageName)
    } catch (e: Exception) {
      Log.w(TAG, "isIgnoringBatteryOptimizations failed: ${e.message}")
      false
    }
  }

  @JvmStatic
  fun requestIgnoreBatteryOptimizations(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
    try {
      val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    } catch (_: Exception) {
      try {
        val fallback = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(fallback)
      } catch (e: Exception) {
        Log.w(TAG, "requestBatteryOptimization fallback failed: ${e.message}")
      }
    }
  }

  @JvmStatic
  fun openUsageStatsSettings(context: Context) {
    try {
      val specific = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(specific)
    } catch (_: Exception) {
      val general = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(general)
    }
  }

  @JvmStatic
  fun requestNotificationPermissionOrOpenSettings(context: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission(context)) {
      if (context is Activity) {
        val showRationale = ActivityCompat.shouldShowRequestPermissionRationale(
          context,
          Manifest.permission.POST_NOTIFICATIONS
        )
        val prefs = context.getSharedPreferences("nettrack_prefs", Context.MODE_PRIVATE)
        val askedBefore = prefs.getBoolean("asked_notif_perm", false)
        if (!askedBefore || showRationale) {
          prefs.edit().putBoolean("asked_notif_perm", true).apply()
          context.runOnUiThread {
            ActivityCompat.requestPermissions(
              context,
              arrayOf(Manifest.permission.POST_NOTIFICATIONS),
              2001
            )
          }
          return
        }
      }
    }
    openNotificationSettings(context)
  }

  @JvmStatic
  fun openNotificationSettings(context: Context) {
    val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
    }
    context.startActivity(intent)
  }

  @JvmStatic
  fun setBackgroundServiceEnabled(context: Context, enabled: Boolean) {
    val prefs = context.getSharedPreferences("nettrack_prefs", Context.MODE_PRIVATE)
    prefs.edit().putBoolean("bg_service_enabled", enabled).commit()
    if (enabled) {
      NetTrackMonitorService.start(context)
    } else {
      NetTrackMonitorService.stop(context)
    }
  }

  @JvmStatic
  fun setBootStartEnabled(context: Context, enabled: Boolean) {
    val prefs = context.getSharedPreferences("nettrack_prefs", Context.MODE_PRIVATE)
    prefs.edit().putBoolean("start_at_boot", enabled).apply()
  }

  @JvmStatic
  fun updateNotificationTelemetry(
    context: Context,
    title: String,
    summary: String,
    expanded: String
  ) {
    NetTrackMonitorService.updateTelemetry(context, title, summary, expanded)
  }

  @JvmStatic
  fun showQuotaAlertNotification(context: Context, title: String, body: String) {
    NetTrackMonitorService.showQuotaAlert(context, title, body)
  }

  /**
   * Queries per-UID network usage since midnight today using Android NetworkStatsManager.
   * Returns tab-delimited entries: "packageName\tappName\trxBytes\ttxBytes"
   */
  @JvmStatic
  fun queryTodayAppUsage(context: Context): Array<String> {
    if (!hasUsageStatsPermission(context)) {
      return emptyArray()
    }

    return try {
      val nsm = context.getSystemService(Context.NETWORK_STATS_SERVICE) as NetworkStatsManager
      val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
      val pm = context.packageManager

      val cal = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
      val startTime = cal.timeInMillis
      val endTime = System.currentTimeMillis()

      // Query today's foreground time per package via UsageStatsManager
      val fgTimeMap = HashMap<String, Long>()
      try {
        val usageList = usm?.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startTime, endTime)
        if (usageList != null) {
          for (u in usageList) {
            val fg = u.totalTimeInForeground
            if (fg > 0) {
              fgTimeMap[u.packageName] = (fgTimeMap[u.packageName] ?: 0L) + fg
            }
          }
        }
      } catch (_: Exception) {}

      val uidMap = HashMap<Int, Pair<Long, Long>>()

      @Suppress("DEPRECATION")
      val networkTypes = intArrayOf(ConnectivityManager.TYPE_WIFI, ConnectivityManager.TYPE_MOBILE)

      for (netType in networkTypes) {
        try {
          val stats = nsm.querySummary(netType, null, startTime, endTime)
          val bucket = NetworkStats.Bucket()
          while (stats.hasNextBucket()) {
            stats.getNextBucket(bucket)
            val uid = bucket.uid
            if (uid < 0) continue
            val prev = uidMap[uid] ?: Pair(0L, 0L)
            uidMap[uid] = Pair(prev.first + bucket.rxBytes, prev.second + bucket.txBytes)
          }
          stats.close()
        } catch (_: Exception) {
          // Ignore unavailable transport
        }
      }

      val results = ArrayList<String>()
      for ((uid, bytes) in uidMap) {
        val rx = bytes.first
        val tx = bytes.second
        if (rx == 0L && tx == 0L) continue

        val packages = pm.getPackagesForUid(uid)
        val pkgName = packages?.firstOrNull() ?: "uid:$uid"
        val appName = try {
          val appInfo = pm.getApplicationInfo(pkgName, 0)
          pm.getApplicationLabel(appInfo).toString()
        } catch (_: Exception) {
          when (uid) {
            1000 -> "Android System"
            0 -> "Linux Kernel / Root"
            else -> pkgName
          }
        }

        val cleanPkg = pkgName.replace("\t", " ")
        val cleanName = appName.replace("\t", " ")
        val fgMs = fgTimeMap[pkgName] ?: 0L
        results.add("$cleanPkg\t$cleanName\t$rx\t$tx\t$fgMs")
      }

      results.toTypedArray()
    } catch (e: Exception) {
      Log.w(TAG, "getPerAppUsage failed: ${e.message}")
      emptyArray()
    }
  }

  /**
   * Saves a source file into public Downloads/NetTrack/<subFolder> and/or Documents/NetTrack/<subFolder>.
   */
  @JvmStatic
  fun saveFromPathToPublicFolders(
    context: Context,
    sourcePath: String,
    fileName: String,
    subFolder: String,
    mimeType: String
  ): String {
    val srcFile = File(sourcePath)
    if (!srcFile.exists()) return ""
    val content = srcFile.readBytes()
    return saveFileToPublicFolders(context, fileName, content, subFolder, mimeType, true, true)
  }

  @JvmStatic
  fun saveFileToPublicFolders(
    context: Context,
    fileName: String,
    content: ByteArray,
    subFolder: String,
    mimeType: String,
    saveToDownloads: Boolean,
    saveToDocuments: Boolean
  ): String {
    val savedLocations = ArrayList<String>()

    if (saveToDownloads) {
      val path = writeToMediaOrLegacy(
        context = context,
        fileName = fileName,
        content = content,
        baseDir = Environment.DIRECTORY_DOWNLOADS,
        subFolder = "NetTrack/$subFolder",
        mimeType = mimeType,
        isDownloads = true
      )
      if (path != null) savedLocations.add(path)
    }

    if (saveToDocuments) {
      val path = writeToMediaOrLegacy(
        context = context,
        fileName = fileName,
        content = content,
        baseDir = Environment.DIRECTORY_DOCUMENTS,
        subFolder = "NetTrack/$subFolder",
        mimeType = mimeType,
        isDownloads = false
      )
      if (path != null) savedLocations.add(path)
    }

    return savedLocations.joinToString(" | ")
  }

  private fun writeToMediaOrLegacy(
    context: Context,
    fileName: String,
    content: ByteArray,
    baseDir: String,
    subFolder: String,
    mimeType: String,
    isDownloads: Boolean
  ): String? {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val resolver = context.contentResolver
        val relativePath = "$baseDir/$subFolder"
        val values = ContentValues().apply {
          put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
          put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
          put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
        }
        val uri = if (isDownloads) {
          MediaStore.Downloads.EXTERNAL_CONTENT_URI
        } else {
          MediaStore.Files.getContentUri("external")
        }
        val inserted = resolver.insert(uri, values) ?: return null
        resolver.openOutputStream(inserted)?.use { it.write(content) }
        "$relativePath/$fileName"
      } else {
        @Suppress("DEPRECATION")
        val root = Environment.getExternalStoragePublicDirectory(baseDir)
        val dir = File(root, subFolder)
        if (!dir.exists()) dir.mkdirs()
        val outFile = File(dir, fileName)
        outFile.writeBytes(content)
        outFile.absolutePath
      }
    } catch (e: Exception) {
      Log.w(TAG, "writeToMediaOrLegacy($fileName) failed: ${e.message}")
      null
    }
  }

  /**
   * Deletes matching public copies from Download/NetTrack/<subFolder> and Documents/NetTrack/<subFolder>.
   */
  @JvmStatic
  fun deletePublicFile(context: Context, fileName: String, subFolder: String): Boolean {
    var deletedAny = false
    val targets = listOf(
      Pair(Environment.DIRECTORY_DOWNLOADS, true),
      Pair(Environment.DIRECTORY_DOCUMENTS, false)
    )
    for ((baseDir, isDownloads) in targets) {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          val resolver = context.contentResolver
          val relativePath = "$baseDir/NetTrack/$subFolder/"
          val uri = if (isDownloads) {
            MediaStore.Downloads.EXTERNAL_CONTENT_URI
          } else {
            MediaStore.Files.getContentUri("external")
          }
          val selection =
            "${MediaStore.MediaColumns.DISPLAY_NAME} = ? AND ${MediaStore.MediaColumns.RELATIVE_PATH} = ?"
          val count = resolver.delete(uri, selection, arrayOf(fileName, relativePath))
          if (count > 0) deletedAny = true
        } else {
          @Suppress("DEPRECATION")
          val root = Environment.getExternalStoragePublicDirectory(baseDir)
          val file = File(File(root, "NetTrack/$subFolder"), fileName)
          if (file.exists() && file.delete()) deletedAny = true
        }
      } catch (e: Exception) {
        Log.w(TAG, "deletePublicFile($fileName, $baseDir) failed: ${e.message}")
      }
    }
    return deletedAny
  }

  private fun colorToHex(color: Int): String {
    return String.format("#%06X", 0xFFFFFF and color)
  }

  @JvmStatic
  fun registerActivity(activity: Activity) {
    currentActivityRef = WeakReference(activity)
  }

  @JvmStatic
  fun unregisterActivity(activity: Activity) {
    if (currentActivityRef?.get() === activity) {
      currentActivityRef = null
    }
  }

  @JvmStatic
  fun hasAppTheme(): Boolean = lastIsDark != null

  @JvmStatic
  fun setSystemBarsAppearance(context: Context, isDark: Boolean) {
    lastIsDark = isDark
    val activity = (context as? Activity) ?: currentActivityRef?.get() ?: return
    applySystemBars(activity, isDark)
  }

  @JvmStatic
  fun reapplySystemBars(activity: Activity) {
    registerActivity(activity)
    val isDark = lastIsDark ?: ((activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
      Configuration.UI_MODE_NIGHT_YES)
    applySystemBars(activity, isDark)
  }

  private fun applySystemBars(activity: Activity, isDark: Boolean) {
    if (activity.isFinishing || activity.isDestroyed) return
    activity.runOnUiThread {
      if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
      val applyToWindow = {
        try {
          if (!activity.isFinishing && !activity.isDestroyed) {
            val window = activity.window
            if (window != null) {
              WindowCompat.setDecorFitsSystemWindows(window, false)
              window.clearFlags(
                WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS or
                  WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION
              )
              window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
              if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                @Suppress("DEPRECATION")
                window.statusBarColor = Color.TRANSPARENT
                @Suppress("DEPRECATION")
                window.navigationBarColor = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                  Color.TRANSPARENT
                } else if (isDark) {
                  Color.TRANSPARENT
                } else {
                  Color.argb(0x80, 0x1B, 0x1B, 0x1B)
                }
              }
              if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.isStatusBarContrastEnforced = false
                window.isNavigationBarContrastEnforced = false
              }
              val controller = WindowCompat.getInsetsController(window, window.decorView)
              controller.isAppearanceLightStatusBars = !isDark
              controller.isAppearanceLightNavigationBars = !isDark
            }
          }
        } catch (_: Exception) {
        }
      }
      applyToWindow()
      activity.window?.decorView?.post { applyToWindow() }
    }
  }

  /**
   * Returns "isDark|accentHex|supportsMonet|primaryHex|secondaryHex|tertiaryHex|surfaceHex"
   */
  @JvmStatic
  fun getSystemThemeInfo(context: Context): String {
    val nightMask = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    val isDark = nightMask == Configuration.UI_MODE_NIGHT_YES
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      return try {
        val accent = colorToHex(ContextCompat.getColor(context, android.R.color.system_accent1_500))
        val primary = colorToHex(
          ContextCompat.getColor(
            context,
            if (isDark) android.R.color.system_accent1_200 else android.R.color.system_accent1_600
          )
        )
        val secondary = colorToHex(
          ContextCompat.getColor(
            context,
            if (isDark) android.R.color.system_accent2_200 else android.R.color.system_accent2_600
          )
        )
        val tertiary = colorToHex(
          ContextCompat.getColor(
            context,
            if (isDark) android.R.color.system_accent3_200 else android.R.color.system_accent3_600
          )
        )
        val surface = colorToHex(
          ContextCompat.getColor(
            context,
            if (isDark) android.R.color.system_neutral1_900 else android.R.color.system_neutral1_50
          )
        )
        "$isDark|$accent|true|$primary|$secondary|$tertiary|$surface"
      } catch (e: Exception) {
        Log.w(TAG, "Monet dynamic color lookup failed: ${e.message}")
        "$isDark||false||||"
      }
    }
    return "$isDark||false||||"
  }

  @JvmStatic
  fun downloadAndInstallApk(context: Context, downloadUrl: String, fileName: String): String {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        !context.packageManager.canRequestPackageInstalls()
      ) {
        val permIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
          data = Uri.parse("package:${context.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(permIntent)
        return "Allow 'Install unknown apps' for NetTrack, then tap Update again"
      }

      val updatesDir = File(context.cacheDir, "updates").apply {
        if (!exists()) mkdirs()
      }
      val safeName = File(fileName.ifBlank { "NetTrack-update.apk" }).name
      val tmpFile = File(updatesDir, "$safeName.tmp")
      val outFile = File(updatesDir, safeName)

      var currentUrl = downloadUrl
      var conn: java.net.HttpURLConnection? = null
      for (hop in 0 until 5) {
        val url = java.net.URL(currentUrl)
        val c = (url.openConnection() as java.net.HttpURLConnection).apply {
          instanceFollowRedirects = false
          connectTimeout = 15000
          readTimeout = 60000
          setRequestProperty("User-Agent", "NetTrack-Updater")
        }
        val code = c.responseCode
        if (code in 300..399) {
          val next = c.getHeaderField("Location")
          c.disconnect()
          if (next.isNullOrBlank()) break
          currentUrl = java.net.URL(url, next).toString()
        } else {
          conn = c
          break
        }
      }

      val activeConn = conn ?: return "Failed to follow update download redirect"
      if (activeConn.responseCode !in 200..299) {
        val msg = "Download failed (HTTP ${activeConn.responseCode})"
        activeConn.disconnect()
        return msg
      }

      activeConn.inputStream.use { input ->
        tmpFile.outputStream().use { output ->
          input.copyTo(output)
        }
      }
      activeConn.disconnect()
      if (outFile.exists()) outFile.delete()
      if (!tmpFile.renameTo(outFile)) {
        tmpFile.copyTo(outFile, overwrite = true)
        tmpFile.delete()
      }

      val authority = "${context.packageName}.fileprovider"
      val uri = FileProvider.getUriForFile(context, authority, outFile)
      val installIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, "application/vnd.android.package-archive")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(installIntent)
      ""
    } catch (e: Exception) {
      e.message ?: "Failed to download or launch APK update"
    }
  }
}
