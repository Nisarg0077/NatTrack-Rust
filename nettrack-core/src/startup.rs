#[cfg(windows)]
use std::process::Command;

pub struct DesktopStartup;

impl DesktopStartup {
    pub const TASK_NAME: &'static str = "NetTrack";
    pub const REG_KEY_NAME: &'static str = "NetTrack";

    /// Check if auto-start on boot is enabled
    pub fn is_enabled() -> bool {
        #[cfg(windows)]
        {
            // 1. Check Task Scheduler
            if let Ok(output) = Command::new("schtasks")
                .args(["/query", "/tn", Self::TASK_NAME])
                .output()
            {
                if output.status.success() {
                    return true;
                }
            }

            // 2. Check Registry Run key
            if let Ok(output) = Command::new("reg")
                .args([
                    "query",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    Self::REG_KEY_NAME,
                ])
                .output()
            {
                if output.status.success() {
                    return true;
                }
            }
        }

        false
    }

    /// Enable auto-start with highest execution privileges
    pub fn enable(executable_path: &str) -> Result<(), String> {
        #[cfg(windows)]
        {
            let quoted_path = format!("\"{}\"", executable_path);
            let res = Command::new("schtasks")
                .args([
                    "/create",
                    "/tn",
                    Self::TASK_NAME,
                    "/tr",
                    &quoted_path,
                    "/sc",
                    "ONLOGON",
                    "/rl",
                    "HIGHEST",
                    "/f",
                ])
                .output();

            if let Ok(out) = res {
                if out.status.success() {
                    return Ok(());
                }
            }

            // Fallback: Registry Run key
            let reg_res = Command::new("reg")
                .args([
                    "add",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    Self::REG_KEY_NAME,
                    "/t",
                    "REG_SZ",
                    "/d",
                    executable_path,
                    "/f",
                ])
                .output()
                .map_err(|e| format!("Failed to run reg: {}", e))?;

            if reg_res.status.success() {
                return Ok(());
            }

            return Err("Failed to register startup via schtasks or registry".to_string());
        }

        #[cfg(not(windows))]
        {
            let _ = executable_path;
            Ok(())
        }
    }

    /// Disable auto-start on boot
    pub fn disable() -> Result<(), String> {
        #[cfg(windows)]
        {
            let _ = Command::new("schtasks")
                .args(["/delete", "/tn", Self::TASK_NAME, "/f"])
                .output();

            let _ = Command::new("reg")
                .args([
                    "delete",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    Self::REG_KEY_NAME,
                    "/f",
                ])
                .output();

            Ok(())
        }

        #[cfg(not(windows))]
        {
            Ok(())
        }
    }
}
