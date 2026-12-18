# NetTrack Rust — Native Network Telemetry Suite

NetTrack Rust is a local-first, low-overhead network monitoring and bandwidth analytics application built with **Rust**, **Tauri 2**, **React 19**, and **TypeScript**.

It separates the core telemetry engine (`nettrack-core` + `src-tauri` IPC + `src/hooks/useTelemetry.ts`) from platform-native user interfaces:
- **Windows**: **WinUI 3 / Fluent 2** interface with native Windows 11 **DWM Mica / Acrylic** backdrop blur, rounded Windows Photos-style surfaces, and system tray integration.
- **Android**: **Material 3 Expressive** interface with tonal surface roles, a floating pill navigation bar with sliding indicator, fluid tab transitions, and `TrafficStats` JNI telemetry.

---

## Key Features

### Telemetry & Analytics Engine (`nettrack-core`)
- **Windows Native Monitoring**: Uses Win32 IP Helper APIs (`GetIfTable2`, `GetExtendedTcpTable`, `GetExtendedUdpTable`) with cached PID-to-process resolution.
- **Android Native Monitoring**: Queries `TrafficStats` and `PackageManager` via JNI.
- **Live Speed & EMA Smoothing**: 1-second real-time download/upload speed tracking with Exponential Moving Average smoothing.
- **Monthly Data Quota & Thresholds**: Configurable monthly allowance (10 GB – 200 GB) and warning threshold alerts (70% – 90%).
- **Per-App Breakdown & 7-Day Trends**: Filter by All / User / System apps, sort by Total, Download, Upload, or Name, and inspect 7-day usage history.
- **24-Hour Distribution & Export**: Interactive 24-hour bandwidth histogram and local `.xlsx` / `.csv` report generation.
- **100% Local Privacy**: Zero cloud telemetry or external network calls.

### Platform-Native UI
- **Windows (`src/ui/windows/`)**:
  - Native DWM Mica (`apply_mica`) on Windows 11 with Acrylic fallback on Windows 10 (`window-vibrancy`).
  - Dynamic Dark/Light theme sync (`set_window_theme`).
  - Collapsible `NavigationView`, rounded `WinUICard`, pill `WinUISegmented`, `WinUIToggleSwitch`, and `ContentDialog`.
- **Android (`src/ui/android/`)**:
  - Floating pill `NavigationBar` with sliding `primaryContainer` indicator and M3 Expressive spring easing.
  - Fluid tab entrance transitions, `FilterChip` date selector, `FloatingActionButton`, `M3Switch`, and `ModalBottomSheet` app detail view.

---

## Quick Start

### Windows Desktop
```powershell
cargo run --package nettrack-app
# or
.\scripts\run.ps1 -Platform Windows
```

### Android
```powershell
npx tauri android dev
# or build a debug APK
npx tauri android build --debug --apk --target aarch64
```

---

## Documentation
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Setup & Build Guide](docs/SETUP_AND_BUILD.md)
