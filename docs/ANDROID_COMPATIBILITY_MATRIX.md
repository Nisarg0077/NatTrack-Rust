# Android Compatibility & Device Verification Matrix (`NT-009`)

This document tracks API behavior, permission requirements, and real-device verification for **NetTrack Rust** on Android (`src-tauri/gen/android/app/src/main/java/com/nettrack/app/`).

## Audited Source Guarantees

| Area | Source Location | Guard / Behavior |
| :--- | :--- | :--- |
| **Usage Access (`OPSTR_GET_USAGE_STATS`)** | `NetTrackBridge.hasUsageStatsPermission` | Uses `unsafeCheckOpNoThrow` on API 29+ (`Q`), `checkOpNoThrow` below; handles `MODE_DEFAULT` via `PACKAGE_USAGE_STATS`. Never falsely returns `true` on exception. |
| **Notifications (`POST_NOTIFICATIONS`)** | `NetTrackBridge.hasNotificationPermission` | Checks runtime permission + `areNotificationsEnabled()` on API 33+ (`TIRAMISU`); `areNotificationsEnabled()` on API 28–32. |
| **Permission Bridge Fallback** | `src-tauri/src/commands/android.rs` | Returns `false` with `verified: false` if JNI bridge fails (never reports unverified permissions as granted). |
| **Battery Optimization** | `NetTrackBridge.isIgnoringBatteryOptimizations` | Guarded for API 23+; falls back from package-specific intent to general battery optimization settings. |
| **Monotonic Rate Timing** | `NetTrackMonitorService.startTelemetryLoop` | Uses `SystemClock.elapsedRealtime()` (immune to wall-clock/NTP jumps), guards `TrafficStats.UNSUPPORTED (-1L)`, and resets baseline when `dtSec > 10.0s` or counters decrease. |
| **Foreground Service Persistence** | `NetTrackMonitorService.onStartCommand` | Uses `FOREGROUND_SERVICE_TYPE_DATA_SYNC` on API 29+, `START_STICKY`, isolated `:monitor` process, and `.commit()` for cross-process `bg_service_enabled` writes. |
| **Report Sharing & Cleanup** | `NetTrackBridge.shareFile` / `deletePublicFile` | Copies through `FileProvider` for sharing; deletes public MediaStore copies on report removal. |

## Device Test Matrix

| Android Version | API | Key Checks | Status |
| :--- | :-: | :--- | :--- |
| Android 10 (Q) | 29 | `unsafeCheckOpNoThrow`, `NetworkStatsManager`, `FOREGROUND_SERVICE_TYPE_DATA_SYNC` | `[ ]` Pending |
| Android 11–12 (R/S) | 30–31 | Scoped storage (`MediaStore` Downloads/Documents), Monet palette (12+) | `[ ]` Pending |
| Android 13 (Tiramisu) | 33 | Runtime `POST_NOTIFICATIONS` prompt & denial handling | `[ ]` Pending |
| Android 14–15 (U/V) | 34–35 | Foreground service `dataSync` restrictions, edge-to-edge bars | `[ ]` Pending |
| Android 16 | 36 | Compile/target SDK 36 behavior, background persistence | `[ ]` Pending |

## Personal Device Checklist — Redmi Note 10 Pro Max

- [x] Kotlin compile check: `.\src-tauri\gen\android\gradlew.bat -p src-tauri\gen\android compileDebugKotlin` (`BUILD SUCCESSFUL in 1m 8s`)
- [x] Light-mode status bar icons render dark/legible (`WeakReference<Activity>` fix in `NetTrackBridge.kt`)
- [x] Structured bridge diagnostics appear via `adb logcat -s NetTrackBridge` when triggered
- [x] Genuine `.xlsx` export saves cleanly as `NetTrack_Report_*.xlsx` (no `.xlsx.xls`) and opens in Excel / Sheets
- [x] Top bar filter popover chips blur visibly without shifting content; fixed-width live speed pill keeps title stable
- [x] App Usage Details bottom sheet drag handle smoothly slides up to expand and down to collapse/close
- [x] Background `:monitor` notification persists after swiping NetTrack from Recents

## Per-Device Manual Test Procedure

1. **Fresh Install**: Verify Usage Access + Notification prompt appears on launch.
2. **Permission Denied / Revoked**: Deny Usage Access, verify dashboard prompts cleanly and Settings never shows it as granted.
3. **Permission Granted**: Grant Usage Access + Notifications, return to app, verify per-app data & icons load immediately.
4. **Background Persistence**: Swipe NetTrack from Recents; confirm the live notification persists and updates speeds.
5. **Network Switch**: Switch between Wi-Fi and Mobile Data; verify counters continue accumulating without spikes.
6. **Sleep / Wake**: Leave screen off for 10+ minutes; wake device and confirm no speed spike appears in notification.
7. **Report Export / Share / Delete**: Export CSV & Excel, share via Android share sheet, delete report, verify copies are removed from `Download/NetTrack/Reports` and `Documents/NetTrack/Reports`.
8. **In-Place Update**: Install a newer signed APK over the previous signed APK and confirm SQLite history is preserved.
9. **OEM Restrictions (OnePlus / Xiaomi / Samsung / Pixel)**: Test with Battery Optimization **Optimized** vs **Unrestricted** and note any OEM-specific kill behavior.

## Quick ADB Verification Commands

```powershell
# Check connected device & Android version
adb devices -l
adb shell getprop ro.build.version.release
adb shell getprop ro.build.version.sdk

# Inspect live NetTrack :monitor service & notification
adb shell dumpsys activity services com.nettrack.app
adb shell dumpsys notification --noredact | Select-String -Pattern "com.nettrack.app"

# Check Usage Access & Notification ops
adb shell appops get com.nettrack.app GET_USAGE_STATS
adb shell dumpsys package com.nettrack.app | Select-String -Pattern "POST_NOTIFICATIONS"
```
