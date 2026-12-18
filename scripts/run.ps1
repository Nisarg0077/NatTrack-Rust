# =============================================================================
#  NetTrack - Unified Native App Runner (Windows and Android)
#  Powered by Latest Tauri 2.x + Native Webview Hardening
#  Equivalent to: flutter run -d windows | flutter run -d android
# =============================================================================

[CmdletBinding()]
param(
    [ValidateSet("Windows", "Android", "windows", "android")]
    [string]$Platform = "Windows",

    [switch]$Release,
    [switch]$Headless
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
Set-Location $RootDir

$Platform = (Get-Culture).TextInfo.ToTitleCase($Platform.ToLower())

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " [NetTrack] Native App Runner (Tauri 2.x)" -ForegroundColor Cyan
Write-Host "    Target:    $Platform" -ForegroundColor Yellow
Write-Host "    Profile:   $(if ($Release) { 'Release' } else { 'Debug' })" -ForegroundColor Yellow
Write-Host "    Hardening: Context Menu & Web Defaults Blocked" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan

if ($Platform -eq "Windows") {
    Write-Host "`n[*] Running NetTrack Windows Desktop Native App..." -ForegroundColor Green

    $runCmd = "cargo run --package nettrack-app"
    if ($Release) {
        $runCmd += " --release"
    }

    Write-Host "[>] Executing: $runCmd" -ForegroundColor Gray
    Write-Host "`n[+] NetTrack Apple Liquid Glass native window launched." -ForegroundColor Cyan
    Invoke-Expression $runCmd
}
elseif ($Platform -eq "Android") {
    Write-Host "`n[*] Preparing Tauri 2 Android Environment..." -ForegroundColor Green

    # Check for Windows Developer Mode (required by Tauri to create symlinks for jniLibs)
    $devMode = (Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock" -Name "AllowDevelopmentWithoutDevLicense" -ErrorAction SilentlyContinue).AllowDevelopmentWithoutDevLicense
    if ($devMode -ne 1) {
        Write-Host "[!] Note: Windows Developer Mode is currently OFF." -ForegroundColor Yellow
        Write-Host "    Tauri needs Developer Mode enabled to symlink Android native libraries (.so)." -ForegroundColor Yellow
        Write-Host "    To enable: Open Settings -> System -> For developers -> Toggle Developer Mode to ON." -ForegroundColor Cyan
    }

    # Automatically set Android SDK and NDK environment variables
    $sdkDefault = "$env:LOCALAPPDATA\Android\Sdk"
    if (-not $env:ANDROID_HOME -and (Test-Path $sdkDefault)) {
        $env:ANDROID_HOME = $sdkDefault
        $env:ANDROID_SDK_ROOT = $sdkDefault
    }
    if (Test-Path "$sdkDefault\platform-tools") {
        $env:Path = "$sdkDefault\platform-tools;$env:Path"
    }

    # Locate ADB
    $adb = if (Get-Command "adb" -ErrorAction SilentlyContinue) {
        "adb"
    } elseif (Test-Path "$sdkDefault\platform-tools\adb.exe") {
        "$sdkDefault\platform-tools\adb.exe"
    } elseif (Test-Path "C:\adb\adb.exe") {
        "C:\adb\adb.exe"
    } else {
        $null
    }

    if (-not $adb) {
        Write-Host "[!] ADB not found in PATH or C:\adb\adb.exe." -ForegroundColor Yellow
        Write-Host "    Please ensure Android SDK Platform Tools are installed." -ForegroundColor Yellow
        Write-Host "    You can run or build with Tauri Android CLI:" -ForegroundColor White
        Write-Host "    npx tauri android build" -ForegroundColor Cyan
        exit 1
    }

    Write-Host "[*] Checking connected Android devices via ADB..." -ForegroundColor Cyan
    $devices = & $adb devices | Where-Object { $_ -match "\bdevice\b" -and $_ -notmatch "List of" }

    if (-not $devices) {
        Write-Host "`n[!] No Android device or emulator currently connected." -ForegroundColor Yellow
        Write-Host "    To run on an Android device:" -ForegroundColor White
        Write-Host "    1. Connect an Android phone with USB Debugging enabled, OR" -ForegroundColor Gray
        Write-Host "    2. Start an Android Virtual Device (AVD) emulator." -ForegroundColor Gray
        Write-Host "`n    Tauri 2 Android commands:" -ForegroundColor White
        Write-Host "    - Dev:    npx tauri android dev" -ForegroundColor Cyan
        Write-Host "    - Build:  npx tauri android build" -ForegroundColor Cyan
        exit 0
    }

    Write-Host "[v] Found active Android device: $devices" -ForegroundColor Green

    # Automatically set ADB port reversal for Tauri dev server (port 1430)
    # Bypasses Windows Firewall and Cloudflare WARP/VPN network isolation over USB
    Write-Host "[*] Forwarding development server port (1430) via ADB reverse..." -ForegroundColor Gray
    & $adb reverse tcp:1430 tcp:1430 2>$null

    Write-Host "[*] Launching NetTrack on Android device via Tauri..." -ForegroundColor Cyan
    if ($Release) {
        npx tauri android dev --release --host 127.0.0.1
    } else {
        npx tauri android dev --host 127.0.0.1
    }
}
