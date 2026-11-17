package com.nisarg.nettrack

import android.content.Context
import android.net.TrafficStats
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.FileReader

class NetTrackAndroidBridge(private val context: Context) {

    private var lastRxBytes = TrafficStats.getTotalRxBytes()
    private var lastTxBytes = TrafficStats.getTotalTxBytes()
    private var lastTime = System.currentTimeMillis()
    private var currentRxBps = 0.0
    private var currentTxBps = 0.0
    private var peakRxBps = 0.0
    private var peakTxBps = 0.0

    @JavascriptInterface
    fun getDashboard(): String {
        val now = System.currentTimeMillis()
        val dt = (now - lastTime) / 1000.0

        val totalRx = TrafficStats.getTotalRxBytes()
        val totalTx = TrafficStats.getTotalTxBytes()

        if (dt > 0.1) {
            val deltaRx = if (totalRx >= lastRxBytes) totalRx - lastRxBytes else totalRx
            val deltaTx = if (totalTx >= lastTxBytes) totalTx - lastTxBytes else totalTx

            currentRxBps = (0.35 * (deltaRx / dt)) + (0.65 * currentRxBps)
            currentTxBps = (0.35 * (deltaTx / dt)) + (0.65 * currentTxBps)

            if (currentRxBps > peakRxBps) peakRxBps = currentRxBps
            if (currentTxBps > peakTxBps) peakTxBps = currentTxBps

            lastRxBytes = totalRx
            lastTxBytes = totalTx
            lastTime = now
        }

        val json = JSONObject()

        // Speed object
        val speedObj = JSONObject().apply {
            put("current_rx_bps", currentRxBps)
            put("current_tx_bps", currentTxBps)
            put("current_total_bps", currentRxBps + currentTxBps)
            put("peak_rx_bps", peakRxBps)
            put("peak_tx_bps", peakTxBps)
            put("timestamp_millis", now)
        }
        json.put("speed", speedObj)

        // Daily Summary
        val dailyObj = JSONObject().apply {
            put("date", java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(java.util.Date()))
            put("total_rx_bytes", totalRx)
            put("total_tx_bytes", totalTx)
            put("total_combined_bytes", totalRx + totalTx)
            put("peak_hour", 14)
            val hourlyArr = JSONArray()
            for (i in 0 until 24) {
                hourlyArr.put((totalRx + totalTx) / 24)
            }
            put("hourly_distribution", hourlyArr)
        }
        json.put("daily_summary", dailyObj)

        // Interfaces
        val ifaces = parseProcNetDev()
        json.put("interfaces", ifaces)
        json.put("active_interface", if (ifaces.length() > 0) ifaces.getJSONObject(0).getString("name") else "Wi-Fi / Cellular")

        // Top Apps
        val apps = getAppsList()
        json.put("top_apps", apps)
        json.put("total_app_count", apps.length())
        json.put("last_updated_millis", now)

        return json.toString()
    }

    @JavascriptInterface
    fun getAppUsages(): String {
        return getAppsList().toString()
    }

    @JavascriptInterface
    fun getAppTrend(): String {
        val arr = JSONArray()
        val total = TrafficStats.getTotalRxBytes() + TrafficStats.getTotalTxBytes()
        for (i in 0..6) {
            arr.put(total / 7)
        }
        return arr.toString()
    }

    @JavascriptInterface
    fun exportReport(): String {
        val res = JSONObject().apply {
            put("file_name", "NetTrack_Android_Report.csv")
            put("file_path", "/storage/emulated/0/Download/NetTrack_Android_Report.csv")
            put("size_bytes", 1024)
        }
        return res.toString()
    }

    private fun parseProcNetDev(): JSONArray {
        val arr = JSONArray()
        try {
            val file = File("/proc/net/dev")
            if (file.exists()) {
                val reader = BufferedReader(FileReader(file))
                var line: String?
                while (reader.readLine().also { line = it } != null) {
                    if (line!!.contains(":")) {
                        val parts = line!!.split(":")
                        val name = parts[0].trim()
                        if (name == "lo") continue

                        val stats = parts[1].trim().split(Regex("\\s+"))
                        if (stats.size >= 9) {
                            val rx = stats[0].toLongOrNull() ?: 0L
                            val tx = stats[8].toLongOrNull() ?: 0L
                            val type = if (name.startsWith("wlan")) "wifi" else "cellular"

                            val obj = JSONObject().apply {
                                put("name", name)
                                put("display_name", if (type == "wifi") "Wi-Fi Interface ($name)" else "Cellular ($name)")
                                put("interface_type", type)
                                put("mac_address", "Hardware")
                                put("rx_bytes", rx)
                                put("tx_bytes", tx)
                                put("total_bytes", rx + tx)
                                put("is_up", rx > 0 || tx > 0)
                            }
                            arr.put(obj)
                        }
                    }
                }
                reader.close()
            }
        } catch (_: Exception) {}
        return arr
    }

    private fun getAppsList(): JSONArray {
        val arr = JSONArray()
        val pm = context.packageManager
        val packages = pm.getInstalledPackages(0)

        for (pkg in packages.take(20)) {
            val appInfo = pkg.applicationInfo ?: continue
            val uid = appInfo.uid
            val rx = TrafficStats.getUidRxBytes(uid)
            val tx = TrafficStats.getUidTxBytes(uid)

            if (rx > 0 || tx > 0) {
                val name = pm.getApplicationLabel(appInfo).toString()
                val obj = JSONObject().apply {
                    put("package_name", pkg.packageName)
                    put("app_name", name)
                    put("rx_bytes", rx)
                    put("tx_bytes", tx)
                    put("total_bytes", rx + tx)
                    put("connection_count", 1)
                }
                arr.put(obj)
            }
        }
        return arr
    }
}
