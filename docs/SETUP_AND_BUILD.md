# Setup & Build Guide

## Prerequisites

### Common
- **Rust** (`rustup` stable toolchain, 1.75+)
- **Node.js** (v18+ / v22+) and **npm**

### Windows Desktop
- **Visual Studio Build Tools** (Desktop development with C++ / `link.exe` MSVC linker)
- **WebView2 Runtime** (pre-installed on Windows 10/11)

### Android
- **Java 17** (`JAVA_HOME` pointing to JDK 17)
- **Android SDK & Command Line Tools** (`ANDROID_HOME` e.g. `%LOCALAPPDATA%\Android\Sdk`)
  - `platform-tools`
  - `platforms;android-36`
  - `build-tools;35.0.0`
  - `ndk;29.0.13846066` (`NDK_HOME` pointing to this directory)
- **Rust Android Target**:
  ```powershell
  rustup target add aarch64-linux-android
  ```

---

## Development & Build Commands

### Frontend Only
```powershell
npm install
npm run build        # Runs tsc && vite build
```

### Rust Core Tests & Desktop Check
```powershell
cargo test --package nettrack-core
cargo check --package nettrack-app
```

### Run Windows Desktop App
```powershell
cargo run --package nettrack-app
# or
.\scripts\run.ps1 -Platform Windows
```
> **Note**: Closing the Windows window minimizes NetTrack to the system tray. Right-click the tray icon and select **Quit NetTrack** before rebuilding `nettrack-app.exe`.

### Run / Build Android App
```powershell
# Live development on connected ADB device
npx tauri android dev

# Build debug APK for arm64 (aarch64)
npx tauri android build --debug --apk --target aarch64

# Install & launch APK manually via ADB
adb install -r src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk
adb shell am start -n com.nettrack.app.debug/com.nettrack.app.MainActivity
```
