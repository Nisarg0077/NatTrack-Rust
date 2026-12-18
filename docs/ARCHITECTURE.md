# NetTrack Architecture

NetTrack cleanly separates **backend telemetry**, **IPC & domain state**, and **platform-native UI**.

```
NetTrack-Rust/
├── nettrack-core/              # Pure Rust telemetry, analytics, storage & export engine
│   ├── src/
│   │   ├── models.rs           # Shared serializable structs (DashboardPayload, AppUsage, etc.)
│   │   ├── engine.rs           # Background sampling worker & accumulator
│   │   ├── analytics.rs        # EMA rate smoothing & peak hour detection
│   │   ├── storage/            # Atomic local persistence
│   │   ├── exporter/           # CSV & XLSX report generation
│   │   ├── monitor/            # OS drivers (windows.rs, android.rs, mock.rs)
│   │   └── startup.rs          # Windows Task Scheduler integration
│   └── tests/telemetry_tests.rs
│
├── src-tauri/                  # Tauri 2 host & native platform integration
│   ├── src/
│   │   ├── lib.rs              # Tauri builder, command registration & setup hooks
│   │   ├── services/           # TelemetryService state wrapper
│   │   ├── commands/           # IPC commands (telemetry, apps, export, settings)
│   │   └── platform/
│   │       ├── desktop.rs      # System tray, close-to-tray, Windows DWM Mica/Acrylic
│   │       └── mobile.rs       # Android lifecycle hooks
│   └── gen/android/            # Android Gradle project (TauriActivity, edge-to-edge)
│
└── src/                        # React 19 + TypeScript Frontend
    ├── types/telemetry.ts      # TypeScript interfaces matching nettrack-core::models
    ├── services/tauri.ts       # Tauri IPC client with browser preview fallbacks
    ├── hooks/
    │   ├── useTelemetry.ts     # Centralized domain state, polling, export & settings
    │   └── usePlatform.ts      # Routes 'windows' vs 'android' UI target
    ├── components/common/      # Shared UI-agnostic utilities (AnimatedCounter, UsageAreaChart, ErrorBoundary)
    ├── styles/
    │   ├── winui3.css          # Windows 11 Mica/Acrylic transparency & Fluent tokens
    │   └── material-expressive.css # Android M3 Expressive tonal palette & spring motion
    └── ui/
        ├── windows/            # WinUI 3 Shell, Dashboard, Apps, Analytics, Export, Settings, Dialog
        └── android/            # Material 3 Expressive Shell, Floating Pill Nav, Views, Bottom Sheet
```

## Layer Responsibilities

1. **`nettrack-core`**: Zero UI knowledge. Collects OS network statistics, computes rates and hourly distributions, persists local history, and generates reports.
2. **`src-tauri`**: Exposes typed Tauri IPC commands and handles OS-native windowing (system tray and Windows DWM vibrancy on desktop; edge-to-edge activity on Android).
3. **`src/hooks/useTelemetry.ts`**: Single source of truth for frontend state, 1-second speed polling, date filtering, theme persistence, and notifications.
4. **`src/ui/windows/` & `src/ui/android/`**: Pure presentation layers consuming props from `App.tsx`, tailored for each OS's native design language and performance profile.
