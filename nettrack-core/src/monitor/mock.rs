use std::sync::atomic::{AtomicU64, Ordering};
use crate::models::{AppUsage, InterfaceType, NetworkInterfaceStats};
use super::NetworkMonitor;

pub struct MockNetworkMonitor {
    rx_counter: AtomicU64,
    tx_counter: AtomicU64,
}

impl MockNetworkMonitor {
    pub fn new() -> Self {
        Self {
            rx_counter: AtomicU64::new(1024 * 1024 * 350), // 350 MB baseline
            tx_counter: AtomicU64::new(1024 * 1024 * 85),  // 85 MB baseline
        }
    }
}

impl NetworkMonitor for MockNetworkMonitor {
    fn get_interface_stats(&self) -> Result<Vec<NetworkInterfaceStats>, String> {
        let rx = self.rx_counter.fetch_add(1024 * 250, Ordering::Relaxed);
        let tx = self.tx_counter.fetch_add(1024 * 60, Ordering::Relaxed);

        Ok(vec![
            NetworkInterfaceStats {
                name: "wlan0".to_string(),
                display_name: "Wi-Fi 6 (802.11ax)".to_string(),
                interface_type: InterfaceType::Wifi,
                mac_address: "F4:B7:E2:81:4A:9C".to_string(),
                ipv4_address: Some("192.168.1.105".to_string()),
                rx_bytes: rx,
                tx_bytes: tx,
                total_bytes: rx + tx,
                is_up: true,
            },
            NetworkInterfaceStats {
                name: "eth0".to_string(),
                display_name: "Ethernet Controller".to_string(),
                interface_type: InterfaceType::Ethernet,
                mac_address: "A0:36:BC:54:11:80".to_string(),
                ipv4_address: None,
                rx_bytes: 0,
                tx_bytes: 0,
                total_bytes: 0,
                is_up: false,
            },
        ])
    }

    fn get_process_network_usage(&self) -> Result<Vec<AppUsage>, String> {
        Ok(vec![
            AppUsage {
                package_name: "chrome.exe".to_string(),
                app_name: "Google Chrome".to_string(),
                rx_bytes: 1024 * 1024 * 145,
                tx_bytes: 1024 * 1024 * 18,
                total_bytes: 1024 * 1024 * 163,
                connection_count: 14,
                icon_base64: None,
                foreground_time_ms: Some(3600_000),
            },
            AppUsage {
                package_name: "spotify.exe".to_string(),
                app_name: "Spotify Music".to_string(),
                rx_bytes: 1024 * 1024 * 82,
                tx_bytes: 1024 * 1024 * 4,
                total_bytes: 1024 * 1024 * 86,
                connection_count: 5,
                icon_base64: None,
                foreground_time_ms: Some(1800_000),
            },
            AppUsage {
                package_name: "discord.exe".to_string(),
                app_name: "Discord".to_string(),
                rx_bytes: 1024 * 1024 * 48,
                tx_bytes: 1024 * 1024 * 12,
                total_bytes: 1024 * 1024 * 60,
                connection_count: 8,
                icon_base64: None,
                foreground_time_ms: Some(2400_000),
            },
            AppUsage {
                package_name: "code.exe".to_string(),
                app_name: "Visual Studio Code".to_string(),
                rx_bytes: 1024 * 1024 * 24,
                tx_bytes: 1024 * 1024 * 3,
                total_bytes: 1024 * 1024 * 27,
                connection_count: 4,
                icon_base64: None,
                foreground_time_ms: Some(7200_000),
            },
            AppUsage {
                package_name: "steam.exe".to_string(),
                app_name: "Steam Client".to_string(),
                rx_bytes: 1024 * 1024 * 15,
                tx_bytes: 1024 * 1024 * 2,
                total_bytes: 1024 * 1024 * 17,
                connection_count: 3,
                icon_base64: None,
                foreground_time_ms: None,
            },
        ])
    }

    fn get_system_totals(&self) -> Result<(u64, u64), String> {
        let rx = self.rx_counter.load(Ordering::Relaxed);
        let tx = self.tx_counter.load(Ordering::Relaxed);
        Ok((rx, tx))
    }
}
