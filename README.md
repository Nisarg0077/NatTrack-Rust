# 🌐 NetTrack Rust — Modern Telemetry Suite (Tauri 2.x & Apple Liquid Glass)

<p align="center">
  <img src="https://img.shields.io/badge/Rust-1.75+-orange?style=for-the-badge&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Android-informational?style=for-the-badge" alt="Platforms" />
  <img src="https://img.shields.io/badge/Framework-Tauri%202.x-blue?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Design-Apple%20Liquid%20Glass-blueviolet?style=for-the-badge" alt="Design" />
  <img src="https://img.shields.io/badge/Hardening-Context%20Menu%20Blocked-success?style=for-the-badge" alt="Hardened" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="License" />
</p>

---

## 📖 Overview

**NetTrack Rust** is a privacy-first, ultra-low-overhead network monitoring and telemetry application ported from Flutter to **Rust + Tauri 2.x**.

### 🛡️ Native App Hardening (No Browser/Web Behavior)
To make NetTrack feel 100% like a native operating system application and remove all web-like interactions:
- **Right-Click Context Menu Blocked**: Context menus are completely disabled across the window (`contextmenu` event captured and canceled).
- **Text Selection & Highlighting Blocked**: Text selection, cursor highlighting, and mobile long-press callouts are globally prevented via CSS (`user-select: none`) and DOM event traps (inputs and textareas remain editable).
- **Drag & Drop Ghosting Blocked**: Dragging images, links, or window elements outside the window is blocked (`dragDropEnabled: false`, `dragstart`/`drop` prevented).
- **Browser Keyboard Shortcuts Blocked**: Accidental reloads (`F5`, `Ctrl+R`), print dialogs (`Ctrl+P`), save dialogs (`Ctrl+S`), source inspect (`Ctrl+U`), find bars (`Ctrl+F`), and back navigation (`Backspace`, `Alt+Left/Right`) are intercepted and blocked.
- **Zooming & Pinching Blocked**: `Ctrl + Mouse Wheel` zooming, multi-touch pinch-to-zoom, and double-tap zoom are locked down (`touch-action: pan-x pan-y`, meta viewport locked).
- **Overscroll & Pull-to-Refresh Blocked**: Bounce overscroll effects and pull-to-refresh are disabled (`overscroll-behavior: none`).

---

## ✨ Key Features & Performance Improvements

### ⚡ Blazing Fast Rust Engine
- **Direct OS Syscalls**: Replaces expensive sub-process spawns (`netstat -e`) with zero-allocation Win32 `GetIfTable2`, `GetExtendedTcpTable`, and `GetExtendedUdpTable` IP Helper APIs.
- **Microsecond PID Resolution**: Instant process image resolution via `OpenProcess` + `QueryFullProcessImageNameW` with a thread-safe LRU caching layer.
- **~85% Less Memory**: Consumes only ~18 MB – 32 MB RAM (down from ~150–220 MB in Dart VM).
- **Sub-300ms Startup**: Instant launch with pure native MSVC/NDK compilation.
- **Compact Binary**: Single standalone binary (~5.0 MB in release mode).

---

### 🎨 Apple Liquid Glass Native Design System
- **Optical Acrylic Glass**: Multi-layer translucent glassmorphic surfaces (`#0A0B0E` Deep Obsidian dark mode & `#E8EEF5` Slate Porcelain light mode).
- **Continuous Squircles & Specular Glint**: Apple continuous-curvature corners with top rim specular hairline highlights.
- **Interactive Liquid Ripple Waves**: Real-time hydrodynamic water ripples propagating outward on mouse clicks and taps via WebGL shader.
- **Ambient Radiant Aurora Mesh**: Subtle background sapphire, indigo, and cyan glowing gradient blobs.

---

### 📊 Real-Time Network Telemetry & Analytics
- **Live Transfer Speed Dials**: Continuous download (RX) and upload (TX) speed monitoring with Exponential Moving Average (EMA) rate smoothing.
- **Interface Breakdown**: Dynamic separation of Wi-Fi (e.g. Wi-Fi 6E MT7922), Ethernet, and Mobile Data adapters with physical MAC addresses.
- **Per-App Usage Tracking**: Socket-level bandwidth attribution, daily accumulators, and percentage metrics.
- **24-Hour Activity Profile**: Hourly distribution histogram with peak usage hour calculation.
- **7-Day Trend Sparklines**: App-level historical consumption tracking across past days.

---

### 📑 Reports & System Integrations
- **Data Exporting**: Instant generation of formatted Excel spreadsheets (`.xlsx` SpreadsheetML with styled headers and totals) and universal `.csv` files.
- **Export Archive Manager**: Built-in history archive to view, open, and manage generated telemetry reports.
- **Windows Task Scheduler Integration**: Auto-start on system boot with highest execution privileges (`schtasks /rl HIGHEST`).

---

## 🏛️ Project Architecture

```
NetTrack-Rust/
├── Cargo.toml                  # Cargo Workspace configuration (default-members: src-tauri)
├── .cargo/config.toml          # Cargo aliases: run-windows, run-android, build-windows, build-android
├── nettrack-core/              # Core telemetry & analytics engine (Pure Rust Library)
│   ├── src/
│   │   ├── models.rs           # Strict data models & serializers
│   │   ├── monitor/            # Hardware telemetry drivers
│   │   │   ├── windows.rs      # Win32 GetIfTable2 & GetExtendedTcpTable
│   │   │   ├── android.rs      # Android /proc/net/dev & TrafficStats
│   │   │   └── mock.rs         # Cross-platform simulation monitor
│   │   ├── storage/            # Atomic crash-resilient local database
│   │   ├── exporter/           # High-speed CSV & Excel XML report generator
│   │   ├── analytics.rs        # EMA rate smoother & peak hour detector
│   │   ├── startup.rs          # Windows Task Scheduler & Registry manager
│   │   └── engine.rs           # Background telemetry orchestrator
│   └── tests/
│       └── telemetry_tests.rs  # Automated unit test suite (5/5 passing)
├── nettrack-cli/               # Diagnostic CLI & headless telemetry utility
│   └── src/
│       └── main.rs
├── src-tauri/                  # Tauri 2.x Application Core (Rust)
│   ├── Cargo.toml              # Tauri dependencies (tauri v2.12.6, tauri-build v2.7.5)
│   ├── tauri.conf.json         # Window configuration, drag-drop disabled, window styling
│   ├── capabilities/           # Tauri 2 permission capabilities
│   └── src/
│       ├── lib.rs              # Tauri IPC command handlers & engine lifecycle
│       └── main.rs             # Windows subsystem desktop bootstrap
├── ui/                         # Apple Liquid Glass UI (HTML5 / CSS3 / WebGL)
│   ├── index.html              # Responsive app layout
│   ├── style.css               # Apple Liquid Glass design system & hardening CSS
│   ├── app.js                  # State controller, Tauri 2 IPC invoker, & web defaults blocker
│   └── shaders/
│       └── liquid_glass.js     # WebGL hardware-accelerated water ripple shader
└── scripts/                    # Automation scripts
    ├── run.ps1                 # Unified runner (Windows & Android)
    └── build.ps1               # Release packager & checksum generator
```

---

## 🚀 Running the App (Like Flutter)

Just like `flutter run -d windows` or `flutter run -d android`, you can build and run NetTrack natively:

### 1. Windows (Desktop Native Window)
```bash
# Simply run with Cargo (defaults to src-tauri nettrack-app)
cargo run

# Or with release optimizations:
cargo run --release

# Or using the direct Cargo alias:
cargo run-windows

# Or using the PowerShell runner:
.\scripts\run.ps1 -Platform Windows

# Or via Tauri CLI:
npx tauri dev
```
- **Experience**: Opens an independent, high-performance desktop window (1140×780) with Liquid Glass styling, zero browser toolbars, no right-click context menu, and direct IPC to Rust.

---

### 2. Android (Physical Device or Emulator)
```bash
# Run directly on connected Android device or emulator via Tauri:
npx tauri android dev

# Or using the PowerShell runner:
.\scripts\run.ps1 -Platform Android

# Build release Android APK/AAB:
npx tauri android build
```
- **Experience**: Compiles the native Rust libraries for Android, installs to device via ADB, and connects directly to Android `TrafficStats` and `/proc/net/dev`.

---

## 🛠️ Build Modes & Packaging

### 1. One-Click Distribution Packaging
```powershell
# Packages complete release distribution in dist\NetTrack-v2.0-Windows-x64\
.\scripts\build.ps1 -Mode Dist

# Full test + release build + packaging
.\scripts\build.ps1 -Mode Release
```

The resulting distribution folder (`dist\NetTrack-v2.0-Windows-x64\`) includes:
- `NetTrack.exe` (~5.0 MB optimized native executable)
- `NetTrack-CLI.exe` (~450 KB diagnostic CLI)
- `assets/` (App icons and branding)
- `README.txt` & `SHA256SUMS.txt`

---

### 2. Manual Cargo Commands

#### Build Debug Mode
```bash
cargo build
```

#### Build Release Mode (LTO, Stripped, Windowed Subsystem)
```bash
cargo build --release
```

#### Run Diagnostic CLI
```bash
# View all detected hardware network adapters
cargo run --package nettrack-cli -- interfaces

# Run live telemetry monitor
cargo run --package nettrack-cli

# Export report to Excel (.xlsx) or CSV
cargo run --package nettrack-cli -- export xlsx
cargo run --package nettrack-cli -- export csv
```

#### Run Automated Unit Tests
```bash
cargo test --package nettrack-core
```

---

## 📄 License

This project is licensed under the **MIT License**.
Crafted with **Tauri 2.x**, **Pure Rust**, and the **Apple Liquid Glass Design System**.
