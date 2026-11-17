@echo off
setlocal
cd /d "%~dp0\.."

echo ============================================================
echo  NetTrack — High-Performance Telemetry Runner
echo ============================================================
echo [1] Run Windows Native App (Dedicated Window)
echo [2] Run Android Native App (ADB / Device)
echo [3] Build Release Package (Optimized + Dist Bundle)
echo [4] Build Debug Binaries
echo [5] Run Automated Unit Tests
echo [6] Clean Artifacts
echo.

set /p choice="Select an option (1-6) [default: 1]: "
if "%choice%"=="" set choice=1

if "%choice%"=="1" (
    powershell -ExecutionPolicy Bypass -File "scripts\run.ps1" -Platform Windows
) else if "%choice%"=="2" (
    powershell -ExecutionPolicy Bypass -File "scripts\run.ps1" -Platform Android
) else if "%choice%"=="3" (
    powershell -ExecutionPolicy Bypass -File "scripts\build.ps1" -Mode Release
) else if "%choice%"=="4" (
    powershell -ExecutionPolicy Bypass -File "scripts\build.ps1" -Mode Debug
) else if "%choice%"=="5" (
    powershell -ExecutionPolicy Bypass -File "scripts\build.ps1" -Mode Test
) else if "%choice%"=="6" (
    powershell -ExecutionPolicy Bypass -File "scripts\build.ps1" -Mode Clean
) else (
    echo Invalid selection. Exiting.
)

pause
