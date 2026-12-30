# Changelog

All notable changes to **NetTrack Rust** are documented in this file.
This file is the single source of truth for both GitHub Releases and the in-app **What's New** viewer in Settings.

## v2.2.0 — Live Windows ETW, Reliability Hardening & Auto-Release
_Released: 2026-12-30_

- **Live Windows Kernel ETW Collector:** Switched elevated `WindowsEtwCollector` to `EVENT_TRACE_SYSTEM_LOGGER_MODE` with `EVENT_TRACE_FLAG_NETWORK_TCPIP` and 1-second buffer flushing (`FlushTimer = 1`), verified capturing real-time TCP/UDP per-PID events on Windows 11. Added per-PID ETW session names, `GetProcessTimes` creation-time PID-reuse protection, and honest `has_events()` gating so **ETW Exact** only displays once real byte events are captured.
- **Polling & Historical Filter Reliability:** Added latest-request ID tracking so rapid date-filter changes never display stale results under a wrong filter (`RV-001`), and replaced `setInterval` with self-scheduling polling featuring an in-flight guard and `visibilitychange` pause/resume (`RV-003`).
- **Database Integrity & Recovery:** Added SQLite `PRAGMA quick_check(1)` with automatic corrupt-file quarantine (`nettrack.db.corrupt-<timestamp>`), structured storage diagnostics, and 5 new recovery/legacy-backup regression tests (`RV-004`).
- **Excel `.xlsx` Accuracy & Validation:** Added an explicit `Unattributed / Other Traffic` row so shares reconcile honestly to system totals, stripped illegal XML 1.0 control characters, and added ZIP32 overflow/bounds checks (`RV-005`).
- **Configurable Auto-Update & In-App Changelog:** Added `auto_check_updates` toggle in Windows & Android Settings (`RV-006`), aligned privacy docs, added portaled **What's New** modal backed by `CHANGELOG.md`, and normalized platform release filenames (`windows-x64-setup.exe`, `windows-x64-release.msi`, `android-arm64-release.apk`) in the automated GitHub Actions release pipeline.
- **Android Hardening & Polish:** Added structured `Log.w("NetTrackBridge", ...)` diagnostics across Kotlin bridge catch blocks (`RV-007`), removed the active navbar pill glow shadow, and verified `compileDebugKotlin` + 7/7 on-device QA checks on Redmi Note 10 Pro Max (`NT-009`).

## v2.1.0 — Floating Glass UI Polish, Monet & True `.xlsx` Export
_Released: 2026-12-29_

- **Windows (WinUI 3 & Fluent 2):** Floating matte Acrylic command bar pills, fixed WebView2 `backdrop-filter` layering, accent-tinted `ResizeObserver` sliding pill indicators across all `WinUISegmented` controls & `ChartWindowFilter`, and animated sidebar navigation indicator.
- **Android (Material 3 Expressive):** Restored default palette for full Monet dynamic colors, fixed light-mode status bar icon contrast, upgraded floating pill navigation dock with morphing spring indicator & directional tab transitions, larger `44px` top bar pills with fixed-width live speed pill and collapsible frosted filter popover, full-width sliding `M3ConnectedGroup` tracks, compact context-aware Refresh FAB, and interactive drag-to-expand/collapse/close App Usage Details bottom sheet.
- **Genuine OOXML `.xlsx` Export:** Replaced legacy SpreadsheetML `.xls` export with a zero-dependency pure-Rust ECMA-376 `.xlsx` ZIP builder (`CRC-32`, real numeric cells, styled headers, formula neutralization) and fixed Android `MediaStore` MIME type so exports save cleanly as `.xlsx` (no `.xlsx.xls`).
- **UI & Accessibility Fixes:** Added live RX/TX `MiniSparkline`s, `TelemetryStatusBadge`, keyboard/ARIA support on 24h & 7-day charts, `Enter` submit for custom quota inputs, human-readable export labels, Android backup Open Folder/Share actions, and accurate `Local Telemetry (Updates via GitHub)` privacy labels.

## v2.0.0 — Elevated Windows ETW Collector & Filter-Aware Analytics
_Released: 2026-12-25_

- **Elevated Windows ETW Collector:** Added optional real-time `Microsoft-Windows-Kernel-Network` ETW session (`win32-etw`) for exact per-PID RX/TX byte counters when launched as Administrator, with automatic fallback to `win32-iphelper` socket-count estimation when non-elevated.
- **App Details & Analytics Polish:** Upgraded Windows and Android app details dialogs with `<AppIcon>`, Download/Upload share bars, and interactive 7-day `AppTrendChart`; made Analytics views filter-aware across `Today`, `Yesterday`, `7 Days`, and `30 Days`.
- **Android Monitor Hardening:** Switched `NetTrackMonitorService` rate timing to monotonic `SystemClock.elapsedRealtime()` with spike protection and added `docs/ANDROID_COMPATIBILITY_MATRIX.md` (`NT-009`).
- **Privacy & Documentation:** Clarified local-only telemetry vs optional GitHub update checks in `README.md` (`NT-002`).

## v1.1.0 — Correctness, Hardening & Diagnostics
_Released: 2026-12-22_

- **Historical Totals & Sampling Safety:** Separated authoritative system-level totals from estimated per-app attribution in exports (`NT-005`), skipped fake zero/reset samples on driver errors (`NT-003`), and added `TelemetryMetadata` + categorized diagnostics ring buffer (`NT-011`, `NT-012`).
- **Storage & Backups:** Added ordered transactional SQLite migrations (`NT-007`), exposed active storage path & temp-fallback warnings in Settings Diagnostics (`NT-006`), added atomic rollover backups, and skipped redundant writes on idle zero-delta ticks.
- **Android & Updater Reliability:** Fixed cross-process `SharedPreferences` race, unverified permission fallback (`NT-004`), MediaStore cleanup on report deletion, frontend polling error visibility (`NT-008`), and strict HTTPS allowlist validation for GitHub release assets (`NT-013`).
- **Export & Rate Smoothing:** Added CSV formula-injection guarding, millisecond-unique filenames, time-normalized EMA smoothing, and wake-from-sleep spike protection.

## v1.0.0 — Initial Cross-Platform Rust Release
_Released: 2026-12-18_

- **Architecture:** Standalone `nettrack-core` Rust telemetry engine, Tauri 2 host, and platform-native React 19 UIs (**WinUI 3** on Windows, **Material 3 Expressive** on Android).
- **Core Features:** Real-time download/upload speed polling, per-application bandwidth tracking, SQLite WAL persistence, monthly data quota alerts, CSV/Excel report exports, JSON backup/restore, Windows system tray & Mica/Acrylic vibrancy, and Android background monitoring service with signed release APKs.
