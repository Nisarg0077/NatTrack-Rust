pub mod android;
pub mod mock;
#[cfg(windows)]
pub mod windows;

use crate::models::{AppUsage, NetworkInterfaceStats};

pub trait NetworkMonitor: Send + Sync {
    /// Retrieve list of all network interfaces and their current traffic statistics
    fn get_interface_stats(&self) -> Result<Vec<NetworkInterfaceStats>, String>;

    /// Retrieve per-process / per-app active network usage
    fn get_process_network_usage(&self) -> Result<Vec<AppUsage>, String>;

    /// Retrieve total system-wide cumulative (RX, TX) bytes
    fn get_system_totals(&self) -> Result<(u64, u64), String>;
}

/// Factory function to create the best platform-native network monitor
pub fn create_platform_monitor() -> Box<dyn NetworkMonitor> {
    #[cfg(windows)]
    {
        Box::new(windows::WindowsNetworkMonitor::new())
    }
    #[cfg(target_os = "android")]
    {
        Box::new(android::AndroidNetworkMonitor::new())
    }
    #[cfg(not(any(windows, target_os = "android")))]
    {
        Box::new(mock::MockNetworkMonitor::new())
    }
}
