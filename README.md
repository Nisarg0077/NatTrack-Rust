# 🌐 NetTrack Rust — Cross-Platform Network Telemetry Suite

<p align="center">
  <img src="https://img.shields.io/badge/Version-2.2.0-6E56CF?style=for-the-badge" alt="Version 2.2.0" />
  <img src="https://img.shields.io/badge/Rust-1.75+-orange?style=for-the-badge&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Tauri-2.x-blue?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/React-19%20%2B%20TypeScript-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Windows-WinUI%203%20%2B%20Mica-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Windows WinUI 3" />
  <img src="https://img.shields.io/badge/Android-Material%203%20Expressive-3DDC84?style=for-the-badge&logo=android&logoColor=black" alt="Android Material 3 Expressive" />
</p>

---

## Overview

**NetTrack Rust** is a local-first, low-overhead network monitoring and bandwidth analytics application built with **Rust**, **Tauri 2**, **React 19**, and **TypeScript**.

The codebase enforces a strict separation between system telemetry and presentation layers:
- **Telemetry Engine (`nettrack-core`)**: A standalone Rust library responsible for OS-level network sampling, Exponential Moving Average (EMA) rate estimation, hourly/daily traffic aggregation, crash-resilient local storage, and spreadsheet report generation.
- **Application Host (`src-tauri`)**: Exposes typed Tauri IPC commands and manages native OS integrations, including the Windows system tray, DWM backdrop vibrancy, and Android edge-to-edge lifecycle handling.
- **Domain State (`src/hooks/useTelemetry.ts`)**: A presentation-agnostic React hook coordinating 1-second throughput polling, date-range filtering, theme persistence, and export workflows.
- **Platform-Native Interfaces (`src/ui/windows/` & `src/ui/android/`)**: Automatically selects **WinUI 3** on desktop or **Material 3 Expressive** on mobile.

> **Local-First Privacy**: All network metrics are collected, processed, and persisted locally on-device with zero cloud telemetry. The only external request is checking GitHub Releases for app updates (enabled on startup by default and configurable/disableable in Settings).

---

## Platform-Native Interfaces

### Windows — WinUI 3 & Fluent 2
- **Native DWM Backdrop Vibrancy**: Integrates `window-vibrancy` (`apply_mica` on Windows 11 with automatic `apply_acrylic` fallback on Windows 10) for hardware-composited desktop translucency.
- **Dynamic Theme & Accent Blending**: Automatically detects Windows Dark/Light mode and blends surfaces with your system accent color (`set_window_theme` + `get_system_theme`).
- **Fluent 2 Component System**: Features a collapsible `NavigationView` with animated accent indicator pills, floating matte Acrylic top command bar pills (Windows 11 Start Menu–style blur), accent-tinted sliding `WinUISegmented` controls, `14px` rounded surface cards, `WinUIToggleSwitch`, `InfoBar` notifications, and `ContentDialog` detail views.
- **System Tray & Startup Integration**: Closing the main window minimizes NetTrack to the Windows notification area (`Show NetTrack`, `Hide to Tray`, `Quit NetTrack`), with optional start-at-boot support.
- **Optional Elevated ETW Per-PID Counters**: When launched as Administrator on Windows, NetTrack starts a real-time `Microsoft-Windows-Kernel-Network` ETW session (`win32-etw`) for exact per-process RX/TX byte counters. When running as a standard user, it falls back seamlessly to `GetExtendedTcpTable` socket-count estimation and clearly marks per-app figures as **Estimated** (`win32-iphelper`).

### Android — Material 3 Expressive
- **Isolated Background Monitoring Service**: Runs `NetTrackMonitorService` in a dedicated `:monitor` process with a native `TrafficStats` + `NetworkStatsManager` loop, monotonic `SystemClock.elapsedRealtime()` timing with wake-from-sleep/reset spike protection, `onTaskRemoved` restart handling, and live telemetry updates in the notification panel.
- **Monet Dynamic Colors & Adaptive System Bars**: Automatically adapts to wallpaper-derived Material 3 palettes (Android 12+) and switches light/dark system status and navigation bar appearance.
- **Floating Pill Navigation Bar & Top Bar**: Detached frosted capsule navigation dock (`rounded-full`) with a morphing spring `primaryContainer` indicator, directional tab transitions, and tap halos. The floating pill top bar features comfortable `44px` controls, a fixed-width live speed pill, and an icon-only collapsible date filter popover with frosted glass chips.
- **App Icons & Foreground Screen Time**: Displays cached app icons via `PackageManager` and foreground usage duration via `UsageStatsManager`.
- **Expressive Controls**: Full-width sliding `M3ConnectedGroup` segmented buttons, compact context-aware Refresh `FloatingActionButton`, `M3Switch` with thumb iconography, and an interactive drag-to-expand/collapse/close `ModalBottomSheet` for app inspection.

---

## Telemetry & Analytics Capabilities

- **Native OS Network Drivers**:
  - **Windows**: Optional elevated ETW (`Microsoft-Windows-Kernel-Network`) for exact per-PID byte counters, with automatic fallback to Win32 IP Helper (`GetIfTable2`, `GetExtendedTcpTable`, `GetExtendedUdpTable`) and cached PID resolution (`30s` TTL).
  - **Android**: Native JNI integration with `TrafficStats`, `NetworkStatsManager`, `UsageStatsManager`, and `PackageManager` (explicit `verified` permission status — never reports unverified permissions as granted).
- **Telemetry Metadata & Structured Diagnostics**: Every snapshot includes `TelemetryMetadata` (`source`, `measured_at_millis`, `is_estimated`, `is_partial`). Categorized events are recorded in a bounded ring buffer (`diagnostics.rs`), and Settings displays schema version, active storage path, temp-fallback warning, and engine health.
- **Filter-Aware Dashboard & Analytics**: Selecting `Today`, `Yesterday`, `7 Days`, or `30 Days` updates both Dashboard and Analytics from authoritative `daily_buckets` (totals, 24h distribution, time-of-day breakdown, peak hour, donut split, and clickable top-app share with `<AppIcon>`).
- **Upgraded App Details**: Windows frosted Fluent 2 dialog and Android Material 3 bottom sheet both include `<AppIcon>`, Download/Upload share bars, and an interactive `AppTrendChart` (hover/tap daily readout, weekday labels, 7-day total, daily avg, and peak day).
- **Verified In-App Updater**: Checks GitHub Releases on user action with strict HTTPS host allowlist validation (`isTrustedGitHubAssetUrl`).
- **Real-Time Throughput & Spike Protection**: 1-second download/upload speed polling with time-normalized EMA smoothing, wake-from-sleep (`dt > 10s`) and counter-reset spike protection, and tabular `AnimatedCounter` transitions.
- **SQLite Storage & Validated Backups**: Local `rusqlite` database (WAL mode, `PRAGMA user_version` schema versioning) that skips redundant writes on idle zero-delta ticks, creates atomic daily rollover backups (`.tmp` + rename), and supports validated transactional JSON backup export/import.
- **Monthly Data Quota & Threshold Alerts**: Supports `No Limit`, preset allowances (`10 GB` – `200 GB`), or custom GB limits, plus configurable warning thresholds (`Off`, presets, or custom %) with OS notifications.
- **Per-Application Bandwidth Breakdown**: Search by application or package identifier, filter by **All / User Apps / System**, sort by Total, Download, Upload, or Name, and inspect 7-day historical sparklines.
- **Filter-Aware Analytics**: Both Windows and Android Analytics views adapt RX/TX totals, the shared `TrafficDonutChart`, and top-app share to the active timeframe (`Today`, `Yesterday`, `7 Days`, `30 Days`), alongside a 24-hour distribution histogram and active adapter diagnostics.
- **Hardened Report Exporting**: Generates genuine ECMA-376 / ISO-29500 **Excel (`.xlsx`)** workbooks (zero-dependency pure-Rust OOXML ZIP + CRC32 builder with styled headers, borders, and numeric byte/share cells compatible with Excel 365, Google Sheets, Apple Numbers, LibreOffice, and mobile apps) and **CSV (`.csv`)** reports (with formula-injection guarding and millisecond-unique filenames) using a shared `CustomDateRangePicker` (custom days/months/years). Export history supports filtering, opening file location, sharing, and deleting (including Android public MediaStore copies).
- **System Diagnostics & In-App Updater**: Settings surfaces the database schema version, temporary-storage fallback warning, and latest engine error (`Healthy` when clear), plus platform-aware update checks and installation from GitHub Releases.

---

## Project Structure

```text
NetTrack-Rust/
├── Cargo.toml                  # Cargo workspace (nettrack-core, src-tauri)
├── .github/workflows/          # CI checks & signed Windows/Android release builds
├── nettrack-core/              # Pure Rust telemetry, analytics, storage & export engine
│   ├── src/
│   │   ├── models.rs           # Serializable domain models (DashboardPayload, AppUsage, TelemetrySettings)
│   │   ├── engine.rs           # Idempotent background worker, clean shutdown & error reporting
│   │   ├── analytics.rs        # Time-normalized EMA rate smoother & peak hour detection
│   │   ├── storage/            # SQLite (WAL) persistence, schema versioning & transactional backups
│   │   ├── exporter/           # Hardened CSV & Excel (.xlsx) report generator
│   │   ├── monitor/            # OS drivers (windows.rs, android.rs, mock.rs)
│   │   └── startup.rs          # Windows Task Scheduler integration
│   └── tests/telemetry_tests.rs
├── src-tauri/                  # Tauri 2 host & OS integration
│   ├── src/
│   │   ├── lib.rs              # Tauri builder & IPC command registration
│   │   ├── services/           # TelemetryService state wrapper
│   │   ├── commands/           # IPC handlers (telemetry, apps, export, settings, android, updater)
│   │   └── platform/           # desktop.rs (tray + DWM vibrancy) & mobile.rs
│   └── gen/android/            # Android Gradle project (:monitor service, NetTrackBridge)
├── src/                        # React 19 + TypeScript frontend
│   ├── types/telemetry.ts      # TypeScript interfaces matching nettrack-core
│   ├── services/
│   │   ├── tauri.ts            # Tauri IPC client with browser preview fallbacks
│   │   └── updater.ts          # GitHub Releases update checker
│   ├── hooks/
│   │   ├── useTelemetry.ts     # Centralized telemetry state, polling & actions
│   │   └── usePlatform.ts      # Platform UI router ('windows' | 'android')
│   ├── components/common/      # Shared components (AnimatedCounter, UsageAreaChart, TrafficDonutChart, CustomDateRangePicker)
│   ├── styles/
│   │   ├── winui3.css          # WinUI 3 Mica/Acrylic design tokens
│   │   └── material-expressive.css # Material 3 Expressive tonal palette & motion
│   └── ui/
│       ├── windows/            # WinUI 3 Shell, Views & ContentDialog
│       └── android/            # Material 3 Expressive Shell, Views & BottomSheet
├── scripts/run.ps1             # Unified Windows / Android runner script
└── docs/                       # Architecture & Setup documentation
```

---

## Quick Start

### Windows Desktop
```powershell
npm install
cargo run --package nettrack-app
# or using the runner script:
.\scripts\run.ps1 -Platform Windows
```
> Closing the Windows window minimizes NetTrack to the system tray. Right-click the tray icon and select **Quit NetTrack** before rebuilding `nettrack-app.exe`.

### Android
```powershell
# Live development on a connected ADB device
npx tauri android dev

# Build debug APK (arm64 / aarch64)
npx tauri android build --debug --apk --target aarch64
```

### Verification
```powershell
npm run build                        # TypeScript type-check + Vite production bundle
cargo test --package nettrack-core   # Core engine unit tests
cargo check --package nettrack-app   # Desktop Rust target check
```

---

## Documentation
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Setup & Build Guide](docs/SETUP_AND_BUILD.md)
- [Android Compatibility Matrix](docs/ANDROID_COMPATIBILITY_MATRIX.md)
