# 🌐 NetTrack Rust — Cross-Platform Network Telemetry Suite

<p align="center">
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

> **Offline-First Privacy**: All network metrics are collected, processed, and persisted locally on-device with zero external network requests or cloud telemetry.

---

## Platform-Native Interfaces

### Windows — WinUI 3 & Fluent 2
- **Native DWM Backdrop Vibrancy**: Integrates `window-vibrancy` (`apply_mica` on Windows 11 with automatic `apply_acrylic` fallback on Windows 10) for hardware-composited desktop translucency.
- **Dynamic Theme Synchronization**: Switching between Dark and Light modes updates both CSS design tokens and the native Windows DWM backdrop in real time via `set_window_theme`.
- **Fluent 2 Component System**: Features a collapsible `NavigationView` with an active indicator pill, pill-shaped `WinUISegmented` and `WinUIButton` controls, `14px` rounded surface cards, `WinUIToggleSwitch`, `InfoBar` notifications, and `ContentDialog` detail views.
- **System Tray Integration**: Closing the main window minimizes NetTrack to the Windows notification area (`Show NetTrack`, `Hide to Tray`, `Quit NetTrack`).

### Android — Material 3 Expressive
- **Floating Pill Navigation Bar**: Detached capsule navigation dock (`rounded-full`) with a hardware-accelerated sliding `primaryContainer` indicator driven by Material 3 Expressive spring easing (`cubic-bezier(0.2, 0.0, 0.0, 1.0)`).
- **Fluid View Transitions**: Keyed entrance animations (`m3-tab-enter`) paired with tonal surface elevation (`surfaceContainerLow` / `surfaceContainerHigh`), avoiding expensive `backdrop-filter` passes for consistent high-refresh-rate scrolling on Android WebView.
- **Expressive Controls**: Scrollable `FilterChip` timeframe selector, Refresh `FloatingActionButton`, `M3ConnectedGroup` morphing segmented buttons, `M3Switch` with thumb iconography, and `ModalBottomSheet` application inspection.

---

## Telemetry & Analytics Capabilities

- **Native OS Network Drivers**:
  - **Windows**: Direct Win32 IP Helper syscalls (`GetIfTable2`, `GetExtendedTcpTable`, `GetExtendedUdpTable`) with cached PID-to-process resolution.
  - **Android**: Native JNI integration with `TrafficStats` and `PackageManager`.
- **Real-Time Throughput & Counters**: 1-second download/upload speed polling with EMA smoothing and tabular `AnimatedCounter` transitions.
- **Monthly Data Quota & Threshold Alerts**: Configurable monthly bandwidth allowance (`10 GB` – `200 GB`) and warning threshold (`70%` – `90%`) with state-driven progress indicators.
- **Per-Application Bandwidth Breakdown**: Search by application or package identifier, filter by **All / User Apps / System**, sort by Total, Download, Upload, or Name, and inspect 7-day historical sparklines.
- **24-Hour Bandwidth Distribution**: Interactive hourly histogram with hover and tap scrubbing, inbound/outbound traffic split, and active network adapter diagnostics (IPv4, MAC address, link state).
- **Local Report Exporting**: Generates **Excel (`.xlsx`)** and **CSV (`.csv`)** reports locally with an integrated export history archive.

---

## Project Structure

```text
NetTrack-Rust/
├── Cargo.toml                  # Cargo workspace (nettrack-core, src-tauri)
├── nettrack-core/              # Pure Rust telemetry, analytics, storage & export engine
│   ├── src/
│   │   ├── models.rs           # Serializable domain models (DashboardPayload, AppUsage, TelemetrySettings)
│   │   ├── engine.rs           # Background sampling worker & accumulator
│   │   ├── analytics.rs        # EMA rate smoother & peak hour detection
│   │   ├── storage/            # Atomic local persistence
│   │   ├── exporter/           # CSV & Excel (.xlsx) report generator
│   │   ├── monitor/            # OS drivers (windows.rs, android.rs, mock.rs)
│   │   └── startup.rs          # Windows Task Scheduler integration
│   └── tests/telemetry_tests.rs
├── src-tauri/                  # Tauri 2 host & OS integration
│   ├── src/
│   │   ├── lib.rs              # Tauri builder & IPC command registration
│   │   ├── services/           # TelemetryService state wrapper
│   │   ├── commands/           # IPC handlers (telemetry, apps, export, settings)
│   │   └── platform/           # desktop.rs (tray + DWM vibrancy) & mobile.rs
│   └── gen/android/            # Android Gradle project (edge-to-edge TauriActivity)
├── src/                        # React 19 + TypeScript frontend
│   ├── types/telemetry.ts      # TypeScript interfaces matching nettrack-core
│   ├── services/tauri.ts       # Tauri IPC client with browser preview fallbacks
│   ├── hooks/
│   │   ├── useTelemetry.ts     # Centralized telemetry state, polling & actions
│   │   └── usePlatform.ts      # Platform UI router ('windows' | 'android')
│   ├── components/common/      # Shared UI-agnostic components (AnimatedCounter, UsageAreaChart)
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
