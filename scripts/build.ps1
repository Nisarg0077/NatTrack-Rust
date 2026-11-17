# =============================================================================
#  NetTrack Rust — Unified Build and Release Packaging Script
# =============================================================================

[CmdletBinding()]
param(
    [ValidateSet("Debug", "Release", "Test", "Dist", "Clean")]
    [string]$Mode = "Release",

    [ValidateSet("Windows", "Android", "All")]
    [string]$Platform = "Windows"
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
Set-Location $RootDir

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " [NetTrack] Build Engine" -ForegroundColor Cyan
Write-Host "    Mode:     $Mode" -ForegroundColor Yellow
Write-Host "    Platform: $Platform" -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Cyan

function Run-Tests {
    Write-Host "`n[*] [1/4] Running automated test suite..." -ForegroundColor Green
    cargo test --workspace --offline
    if ($LASTEXITCODE -ne 0) {
        throw "Unit tests failed!"
    }
    Write-Host "[v] All unit tests passed successfully." -ForegroundColor Green
}

function Build-Windows-Debug {
    Write-Host "`n[*] Building Windows Debug Binaries..." -ForegroundColor Yellow
    cargo build --workspace --offline
    if ($LASTEXITCODE -ne 0) {
        throw "Debug build failed!"
    }
    Write-Host "[v] Debug build complete at target\debug\" -ForegroundColor Green
    Write-Host "  - App: target\debug\nettrack-app.exe (Console logging enabled)" -ForegroundColor Gray
    Write-Host "  - CLI: target\debug\nettrack-cli.exe" -ForegroundColor Gray
}

function Build-Windows-Release {
    Write-Host "`n[*] Building Windows Release Binaries (LTO, Stripped, Windowed Subsystem)..." -ForegroundColor Yellow
    cargo build --workspace --release --offline
    if ($LASTEXITCODE -ne 0) {
        throw "Release build failed!"
    }
    Write-Host "[v] Release compilation finished successfully." -ForegroundColor Green
}

function Package-Distribution {
    $DistDir = Join-Path $RootDir "dist\NetTrack-v2.0-Windows-x64"
    Write-Host "`n[*] Packaging release distribution in $DistDir..." -ForegroundColor Cyan

    if (Test-Path $DistDir) {
        Remove-Item -Path $DistDir -Recurse -Force
    }
    New-Item -ItemType Directory -Path $DistDir -Force | Out-Null

    # Copy optimized executables
    Copy-Item "target\release\nettrack-app.exe" "$DistDir\NetTrack.exe"
    Copy-Item "target\release\nettrack-cli.exe" "$DistDir\NetTrack-CLI.exe"

    # Copy assets
    $AssetsDest = Join-Path $DistDir "assets"
    New-Item -ItemType Directory -Path $AssetsDest -Force | Out-Null
    Copy-Item "assets\*" $AssetsDest -Recurse -Force

    # Generate Quickstart README
    $ReadmeLines = @(
        "========================================================================",
        " NetTrack 2.0 - Modern Apple Liquid Glass Telemetry Suite",
        "========================================================================",
        "",
        "Architecture: Pure Rust (x86_64-pc-windows-msvc)",
        "Design:       Apple iOS 26 and macOS Sequoia Liquid Glass Acrylic System",
        "Performance:  Zero-Process Direct Win32 IP Helper Syscalls",
        "",
        "EXECUTABLES:",
        "- NetTrack.exe      : Standalone desktop app with live Apple Liquid Glass UI",
        "- NetTrack-CLI.exe  : Diagnostic command-line tool",
        "",
        "USAGE:",
        "1. Double-click NetTrack.exe to start monitoring. It will automatically",
        "   launch a dedicated desktop application window.",
        "2. To run with visible debug console in release: NetTrack.exe --debug",
        "3. To run headless in background: NetTrack.exe --headless",
        "",
        "COMMAND-LINE TOOL:",
        "- View interfaces:  NetTrack-CLI.exe interfaces",
        "- Export to Excel:  NetTrack-CLI.exe export xlsx",
        "- Export to CSV:    NetTrack-CLI.exe export csv"
    )
    $ReadmeLines | Set-Content -Path "$DistDir\README.txt"

    # Compute Checksums
    $AppHash = (Get-FileHash "$DistDir\NetTrack.exe" -Algorithm SHA256).Hash
    $CliHash = (Get-FileHash "$DistDir\NetTrack-CLI.exe" -Algorithm SHA256).Hash

    $ChecksumLines = @(
        "NetTrack.exe      SHA256: $AppHash",
        "NetTrack-CLI.exe  SHA256: $CliHash"
    )
    $ChecksumLines | Set-Content -Path "$DistDir\SHA256SUMS.txt"

    $AppSize = (Get-Item "$DistDir\NetTrack.exe").Length / 1KB
    $CliSize = (Get-Item "$DistDir\NetTrack-CLI.exe").Length / 1KB

    Write-Host "`n============================================================" -ForegroundColor Cyan
    Write-Host " [v] RELEASE BUNDLE READY!" -ForegroundColor Green
    Write-Host "    Location: $DistDir" -ForegroundColor White
    Write-Host "    NetTrack.exe:     $([math]::Round($AppSize, 1)) KB (SHA256: $($AppHash.Substring(0,16))...)" -ForegroundColor White
    Write-Host "    NetTrack-CLI.exe: $([math]::Round($CliSize, 1)) KB (SHA256: $($CliHash.Substring(0,16))...)" -ForegroundColor White
    Write-Host "============================================================" -ForegroundColor Cyan
}

function Build-Android {
    Write-Host "`n[*] Building Android release with Tauri 2..." -ForegroundColor Cyan

    $devMode = (Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock" -Name "AllowDevelopmentWithoutDevLicense" -ErrorAction SilentlyContinue).AllowDevelopmentWithoutDevLicense
    if ($devMode -ne 1) {
        Write-Host "[!] Note: Windows Developer Mode is currently OFF." -ForegroundColor Yellow
        Write-Host "    Tauri needs Developer Mode enabled to symlink Android native libraries (.so)." -ForegroundColor Yellow
        Write-Host "    To enable: Open Settings -> System -> For developers -> Toggle Developer Mode to ON." -ForegroundColor Cyan
    }

    npx tauri android build
}

# Main Execution Flow
switch ($Mode) {
    "Debug" {
        Run-Tests
        Build-Windows-Debug
    }
    "Release" {
        Run-Tests
        Build-Windows-Release
        Package-Distribution
    }
    "Dist" {
        Package-Distribution
    }
    "Test" {
        Run-Tests
    }
    "Clean" {
        Write-Host "Cleaning cargo artifacts..." -ForegroundColor Yellow
        cargo clean
        Remove-Item -Path "dist" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "[v] Clean completed." -ForegroundColor Green
    }
}

if ($Platform -eq "Android" -or $Platform -eq "All") {
    Build-Android
}
