use std::collections::HashMap;
use std::fs::File;
use std::io::{BufRead, BufReader};
use crate::models::{AppUsage, InterfaceType, NetworkInterfaceStats};
use super::NetworkMonitor;

pub struct AndroidNetworkMonitor;

impl AndroidNetworkMonitor {
    pub fn new() -> Self {
        Self
    }

    /// Read interface statistics from /proc/net/dev
    fn parse_proc_net_dev(&self) -> Result<Vec<NetworkInterfaceStats>, String> {
        let file = File::open("/proc/net/dev").map_err(|e| format!("Cannot open /proc/net/dev: {}", e))?;
        let reader = BufReader::new(file);
        let mut list = Vec::new();

        for line in reader.lines().flatten() {
            if !line.contains(':') {
                continue;
            }
            let mut parts = line.split(':');
            let iface_name = match parts.next() {
                Some(name) => name.trim().to_string(),
                None => continue,
            };

            let data_str = match parts.next() {
                Some(data) => data.trim(),
                None => continue,
            };

            let fields: Vec<&str> = data_str.split_whitespace().collect();
            if fields.len() < 9 {
                continue;
            }

            let rx_bytes = fields[0].parse::<u64>().unwrap_or(0);
            let tx_bytes = fields[8].parse::<u64>().unwrap_or(0);

            if iface_name == "lo" {
                continue;
            }

            let (iface_type, display_name) = if iface_name.starts_with("wlan") {
                (InterfaceType::Wifi, format!("Wi-Fi ({})", iface_name))
            } else if iface_name.starts_with("rmnet") || iface_name.starts_with("ccmni") {
                (InterfaceType::Cellular, format!("Mobile Data ({})", iface_name))
            } else if iface_name.starts_with("eth") {
                (InterfaceType::Ethernet, format!("Ethernet ({})", iface_name))
            } else {
                (InterfaceType::Other, iface_name.clone())
            };

            list.push(NetworkInterfaceStats {
                name: iface_name,
                display_name,
                interface_type: iface_type,
                mac_address: String::new(),
                ipv4_address: None,
                rx_bytes,
                tx_bytes,
                total_bytes: rx_bytes.saturating_add(tx_bytes),
                is_up: rx_bytes > 0 || tx_bytes > 0,
            });
        }

        Ok(list)
    }

    /// Parse UID traffic from /proc/net/xt_qtaguid/stats if available
    fn parse_proc_qtaguid(&self) -> Result<HashMap<u32, (u64, u64)>, String> {
        let mut map: HashMap<u32, (u64, u64)> = HashMap::new();
        let Ok(file) = File::open("/proc/net/xt_qtaguid/stats") else {
            return Ok(map);
        };
        let reader = BufReader::new(file);

        for line in reader.lines().flatten() {
            let fields: Vec<&str> = line.split_whitespace().collect();
            // Format: idx iface acct_tag_hex uid_tag_int cnt_set rx_bytes rx_packets tx_bytes tx_packets ...
            if fields.len() >= 8 {
                if let (Ok(uid), Ok(rx), Ok(tx)) = (
                    fields[3].parse::<u32>(),
                    fields[5].parse::<u64>(),
                    fields[7].parse::<u64>(),
                ) {
                    let entry = map.entry(uid).or_insert((0, 0));
                    entry.0 = entry.0.saturating_add(rx);
                    entry.1 = entry.1.saturating_add(tx);
                }
            }
        }

        Ok(map)
    }
}

impl NetworkMonitor for AndroidNetworkMonitor {
    fn get_interface_stats(&self) -> Result<Vec<NetworkInterfaceStats>, String> {
        self.parse_proc_net_dev()
    }

    fn get_process_network_usage(&self) -> Result<Vec<AppUsage>, String> {
        let uid_stats = self.parse_proc_qtaguid()?;
        let mut apps = Vec::new();

        for (uid, (rx, tx)) in uid_stats {
            if rx == 0 && tx == 0 {
                continue;
            }
            apps.push(AppUsage {
                package_name: format!("uid:{}", uid),
                app_name: format!("App #{}", uid),
                rx_bytes: rx,
                tx_bytes: tx,
                total_bytes: rx.saturating_add(tx),
                connection_count: 1,
                icon_base64: None,
                foreground_time_ms: None,
            });
        }

        apps.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes));
        Ok(apps)
    }

    fn get_system_totals(&self) -> Result<(u64, u64), String> {
        let ifaces = self.parse_proc_net_dev()?;
        let mut total_rx = 0u64;
        let mut total_tx = 0u64;
        for iface in ifaces {
            total_rx = total_rx.saturating_add(iface.rx_bytes);
            total_tx = total_tx.saturating_add(iface.tx_bytes);
        }
        Ok((total_rx, total_tx))
    }
}
