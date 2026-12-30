# Changelog

All notable changes to **NetTrack Rust** are documented in this file.
This file is the single source of truth for both GitHub Releases and the in-app **What's New** viewer in Settings.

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
