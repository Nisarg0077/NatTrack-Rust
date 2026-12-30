use std::collections::HashMap;
use std::ffi::OsString;
use std::os::windows::ffi::OsStringExt;
use std::path::Path;
use std::sync::RwLock;
use std::time::{Duration, Instant};

use windows_sys::Win32::Foundation::{CloseHandle, FILETIME, NO_ERROR};
use windows_sys::Win32::NetworkManagement::IpHelper::{
    FreeMibTable, GetExtendedTcpTable, GetExtendedUdpTable, GetIfTable2, MIB_IF_ROW2,
    MIB_IF_TABLE2, MIB_TCPTABLE_OWNER_PID, MIB_UDPTABLE_OWNER_PID,
    TCP_TABLE_OWNER_PID_CONNECTIONS, UDP_TABLE_OWNER_PID,
};
use windows_sys::Win32::Networking::WinSock::{AF_INET, AF_INET6};
use windows_sys::Win32::Security::{
    GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY,
};
use windows_sys::Win32::System::Threading::{
    GetCurrentProcess, GetProcessTimes, OpenProcess, OpenProcessToken, QueryFullProcessImageNameW,
    PROCESS_QUERY_LIMITED_INFORMATION,
};

use crate::models::{AppUsage, InterfaceType, NetworkInterfaceStats};
use super::windows_etw::WindowsEtwCollector;
use super::NetworkMonitor;

pub struct WindowsNetworkMonitor {
    // pid -> (executable_name, process_creation_filetime, cached_at)
    pid_cache: RwLock<HashMap<u32, (String, u64, Instant)>>,
    etw: Option<WindowsEtwCollector>,
}

impl WindowsNetworkMonitor {
    pub fn new() -> Self {
        let etw = WindowsEtwCollector::try_start();
        Self {
            pid_cache: RwLock::new(HashMap::new()),
            etw,
        }
    }

    /// Returns true if the current process holds an elevated Administrator token.
    /// Required before enabling a future kernel ETW (`Microsoft-Windows-Kernel-Network`) session.
    pub fn is_process_elevated() -> bool {
        unsafe {
            let mut token = std::ptr::null_mut();
            if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
                return false;
            }
            let mut elevation = TOKEN_ELEVATION { TokenIsElevated: 0 };
            let mut returned_len = 0u32;
            let ok = GetTokenInformation(
                token,
                TokenElevation,
                &mut elevation as *mut _ as *mut _,
                std::mem::size_of::<TOKEN_ELEVATION>() as u32,
                &mut returned_len,
            );
            CloseHandle(token);
            ok != 0 && elevation.TokenIsElevated != 0
        }
    }

    /// Human-readable description of the active Windows attribution capability.
    pub fn attribution_backend_status() -> &'static str {
        if Self::is_process_elevated() {
            "Elevated (ETW per-PID byte counters active)"
        } else {
            "Standard user (socket-table estimation; run as Administrator for exact ETW per-PID counters)"
        }
    }

    unsafe fn query_process_creation_time(handle: windows_sys::Win32::Foundation::HANDLE) -> u64 {
        let mut creation = FILETIME {
            dwLowDateTime: 0,
            dwHighDateTime: 0,
        };
        let mut exit = creation;
        let mut kernel = creation;
        let mut user = creation;
        if GetProcessTimes(handle, &mut creation, &mut exit, &mut kernel, &mut user) != 0 {
            ((creation.dwHighDateTime as u64) << 32) | (creation.dwLowDateTime as u64)
        } else {
            0
        }
    }

    /// Resolve a process ID to an executable file name with creation-time PID-reuse protection
    fn resolve_process_name(&self, pid: u32) -> String {
        if pid == 0 {
            return "System Idle Process".to_string();
        }
        if pid == 4 {
            return "System".to_string();
        }

        // Open process to verify creation time against cache so reused PIDs never inherit stale names
        let (name, creation_time) = unsafe {
            let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if handle.is_null() {
                return format!("PID:{}", pid);
            }

            let creation_time = Self::query_process_creation_time(handle);
            if creation_time != 0 {
                if let Ok(cache) = self.pid_cache.read() {
                    if let Some((cached_name, cached_ct, time)) = cache.get(&pid) {
                        if *cached_ct == creation_time && time.elapsed() < Duration::from_secs(30) {
                            CloseHandle(handle);
                            return cached_name.clone();
                        }
                    }
                }
            }

            let mut buffer = [0u16; 1024];
            let mut size = buffer.len() as u32;
            let success = QueryFullProcessImageNameW(handle, 0, buffer.as_mut_ptr(), &mut size);
            CloseHandle(handle);

            let resolved = if success != 0 && size > 0 {
                let os_str = OsString::from_wide(&buffer[..size as usize]);
                if let Ok(path_str) = os_str.into_string() {
                    Path::new(&path_str)
                        .file_name()
                        .and_then(|n| n.to_str())
                        .map(|s| s.to_string())
                        .unwrap_or(path_str)
                } else {
                    format!("PID:{}", pid)
                }
            } else {
                format!("PID:{}", pid)
            };
            (resolved, creation_time)
        };

        if let Ok(mut cache) = self.pid_cache.write() {
            cache.insert(pid, (name.clone(), creation_time, Instant::now()));
        }

        name
    }

    /// Collect active TCP and UDP connection counts mapped to process names
    fn collect_active_connections(&self) -> HashMap<String, u32> {
        let mut app_conns: HashMap<String, u32> = HashMap::new();

        unsafe {
            // 1. IPv4 TCP Table
            let mut size: u32 = 0;
            GetExtendedTcpTable(
                std::ptr::null_mut(),
                &mut size,
                0,
                AF_INET as u32,
                TCP_TABLE_OWNER_PID_CONNECTIONS,
                0,
            );
            if size > 0 {
                let mut buffer: Vec<u8> = vec![0; size as usize];
                if GetExtendedTcpTable(
                    buffer.as_mut_ptr() as *mut _,
                    &mut size,
                    0,
                    AF_INET as u32,
                    TCP_TABLE_OWNER_PID_CONNECTIONS,
                    0,
                ) == NO_ERROR
                {
                    let p_table = buffer.as_ptr() as *const MIB_TCPTABLE_OWNER_PID;
                    let num_entries = (*p_table).dwNumEntries;
                    let table_ptr = (*p_table).table.as_ptr();

                    for i in 0..num_entries {
                        let row = table_ptr.add(i as usize);
                        let pid = (*row).dwOwningPid;
                        let proc_name = self.resolve_process_name(pid);
                        *app_conns.entry(proc_name).or_insert(0) += 1;
                    }
                }
            }

            // 2. IPv6 TCP Table
            let mut size6: u32 = 0;
            GetExtendedTcpTable(
                std::ptr::null_mut(),
                &mut size6,
                0,
                AF_INET6 as u32,
                TCP_TABLE_OWNER_PID_CONNECTIONS,
                0,
            );
            if size6 > 0 {
                let mut buffer: Vec<u8> = vec![0; size6 as usize];
                if GetExtendedTcpTable(
                    buffer.as_mut_ptr() as *mut _,
                    &mut size6,
                    0,
                    AF_INET6 as u32,
                    TCP_TABLE_OWNER_PID_CONNECTIONS,
                    0,
                ) == NO_ERROR
                {
                    let p_table = buffer.as_ptr() as *const MIB_TCPTABLE_OWNER_PID;
                    let num_entries = (*p_table).dwNumEntries;
                    let table_ptr = (*p_table).table.as_ptr();

                    for i in 0..num_entries {
                        let row = table_ptr.add(i as usize);
                        let pid = (*row).dwOwningPid;
                        let proc_name = self.resolve_process_name(pid);
                        *app_conns.entry(proc_name).or_insert(0) += 1;
                    }
                }
            }

            // 3. IPv4 UDP Table
            let mut udp_size: u32 = 0;
            GetExtendedUdpTable(
                std::ptr::null_mut(),
                &mut udp_size,
                0,
                AF_INET as u32,
                UDP_TABLE_OWNER_PID,
                0,
            );
            if udp_size > 0 {
                let mut buffer: Vec<u8> = vec![0; udp_size as usize];
                if GetExtendedUdpTable(
                    buffer.as_mut_ptr() as *mut _,
                    &mut udp_size,
                    0,
                    AF_INET as u32,
                    UDP_TABLE_OWNER_PID,
                    0,
                ) == NO_ERROR
                {
                    let p_table = buffer.as_ptr() as *const MIB_UDPTABLE_OWNER_PID;
                    let num_entries = (*p_table).dwNumEntries;
                    let table_ptr = (*p_table).table.as_ptr();

                    for i in 0..num_entries {
                        let row = table_ptr.add(i as usize);
                        let pid = (*row).dwOwningPid;
                        let proc_name = self.resolve_process_name(pid);
                        *app_conns.entry(proc_name).or_insert(0) += 1;
                    }
                }
            }
        }

        // Prune expired PID entries so exited/reused PIDs do not accumulate
        if let Ok(mut cache) = self.pid_cache.write() {
            cache.retain(|_, (_, _, ts)| ts.elapsed() < Duration::from_secs(30));
        }

        app_conns
    }
}

impl NetworkMonitor for WindowsNetworkMonitor {
    fn get_interface_stats(&self) -> Result<Vec<NetworkInterfaceStats>, String> {
        let mut list = Vec::new();

        unsafe {
            let mut p_table: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
            let status = GetIfTable2(&mut p_table);
            if status != NO_ERROR || p_table.is_null() {
                return Err(format!("GetIfTable2 failed with error code: {}", status));
            }

            let num_entries = (*p_table).NumEntries;
            let row_ptr = (*p_table).Table.as_ptr();

            for i in 0..num_entries {
                let row: &MIB_IF_ROW2 = &*row_ptr.add(i as usize);

                // Skip software loopback if desired, or keep as Loopback
                let iface_type = match row.Type {
                    6 => InterfaceType::Ethernet,      // IF_TYPE_ETHERNET_CSMACD
                    71 => InterfaceType::Wifi,          // IF_TYPE_IEEE80211
                    23 | 243 => InterfaceType::Cellular, // IF_TYPE_PPP / IF_TYPE_WWANPP
                    24 => InterfaceType::Loopback,      // IF_TYPE_SOFTWARE_LOOPBACK
                    _ => InterfaceType::Other,
                };

                // Interface Description (Friendly adapter name)
                let desc_len = row.Description.iter().position(|&c| c == 0).unwrap_or(row.Description.len());
                let desc = String::from_utf16_lossy(&row.Description[..desc_len]);

                // Interface Alias
                let alias_len = row.Alias.iter().position(|&c| c == 0).unwrap_or(row.Alias.len());
                let alias = String::from_utf16_lossy(&row.Alias[..alias_len]);

                // Physical MAC Address
                let mut mac = String::new();
                for b in 0..row.PhysicalAddressLength.min(8) {
                    if b > 0 {
                        mac.push(':');
                    }
                    mac.push_str(&format!("{:02X}", row.PhysicalAddress[b as usize]));
                }

                let rx = row.InOctets;
                let tx = row.OutOctets;
                let is_up = row.OperStatus == 1; // IfOperStatusUp

                list.push(NetworkInterfaceStats {
                    name: if alias.is_empty() { desc.clone() } else { alias.clone() },
                    display_name: desc,
                    interface_type: iface_type,
                    mac_address: mac,
                    ipv4_address: None,
                    rx_bytes: rx,
                    tx_bytes: tx,
                    total_bytes: rx.saturating_add(tx),
                    is_up,
                });
            }

            FreeMibTable(p_table as *const _);
        }

        Ok(list)
    }

    fn is_exact_per_app(&self) -> bool {
        self.etw
            .as_ref()
            .is_some_and(|e| e.is_active() && e.has_events())
    }

    fn get_process_network_usage(&self) -> Result<Vec<AppUsage>, String> {
        let active_conns = self.collect_active_connections();
        let mut by_name: HashMap<String, AppUsage> = HashMap::new();

        for (proc_name, count) in active_conns {
            let friendly_name = proc_name
                .strip_suffix(".exe")
                .or_else(|| proc_name.strip_suffix(".EXE"))
                .unwrap_or(&proc_name)
                .to_string();

            by_name.insert(
                proc_name.clone(),
                AppUsage {
                    package_name: proc_name,
                    app_name: friendly_name,
                    rx_bytes: 0,
                    tx_bytes: 0,
                    total_bytes: 0,
                    connection_count: count,
                    icon_base64: None,
                    foreground_time_ms: None,
                },
            );
        }

        // When elevated ETW is active, overlay exact per-PID byte counters
        if let Some(etw) = &self.etw {
            if etw.is_active() {
                for (pid, (rx, tx)) in etw.snapshot_per_pid() {
                    if rx == 0 && tx == 0 {
                        continue;
                    }
                    let proc_name = self.resolve_process_name(pid);
                    let friendly_name = proc_name
                        .strip_suffix(".exe")
                        .or_else(|| proc_name.strip_suffix(".EXE"))
                        .unwrap_or(&proc_name)
                        .to_string();

                    let entry = by_name.entry(proc_name.clone()).or_insert_with(|| AppUsage {
                        package_name: proc_name,
                        app_name: friendly_name,
                        rx_bytes: 0,
                        tx_bytes: 0,
                        total_bytes: 0,
                        connection_count: 0,
                        icon_base64: None,
                        foreground_time_ms: None,
                    });
                    entry.rx_bytes = entry.rx_bytes.saturating_add(rx);
                    entry.tx_bytes = entry.tx_bytes.saturating_add(tx);
                    entry.total_bytes = entry.rx_bytes.saturating_add(entry.tx_bytes);
                }
            }
        }

        let mut apps: Vec<AppUsage> = by_name.into_values().collect();
        if self.is_exact_per_app() {
            apps.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes));
        } else {
            apps.sort_by(|a, b| b.connection_count.cmp(&a.connection_count));
        }
        Ok(apps)
    }

    fn get_system_totals(&self) -> Result<(u64, u64), String> {
        let interfaces = self.get_interface_stats()?;
        let mut total_rx = 0u64;
        let mut total_tx = 0u64;

        for iface in interfaces {
            // Exclude loopback from global hardware total
            if iface.interface_type != InterfaceType::Loopback {
                total_rx = total_rx.saturating_add(iface.rx_bytes);
                total_tx = total_tx.saturating_add(iface.tx_bytes);
            }
        }

        Ok((total_rx, total_tx))
    }
}
