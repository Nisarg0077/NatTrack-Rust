//! Optional elevated ETW (`Microsoft-Windows-Kernel-Network`) per-PID byte collector.
//!
//! When running as Administrator on Windows, this module opens a real-time ETW trace
//! session and accumulates exact per-process RX/TX byte counters from TCP/UDP kernel
//! Send/Receive events. When running non-elevated (standard user), `try_start()`
//! returns `None` immediately so `WindowsNetworkMonitor` seamlessly falls back to
//! `GetExtendedTcpTable` connection-count estimation.

#[cfg(windows)]
use std::collections::HashMap;
#[cfg(windows)]
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(windows)]
use std::sync::{Arc, Mutex};
#[cfg(windows)]
use std::thread::{self, JoinHandle};

#[cfg(windows)]
use crate::diagnostics::{log_event, LogCategory, LogLevel};

/// Parsed direction + byte delta from a single Kernel-Network ETW event.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NetworkDirection {
    Rx,
    Tx,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ParsedNetworkEvent {
    pub pid: u32,
    pub direction: NetworkDirection,
    pub size_bytes: u64,
}

/// Deterministic parser for `Microsoft-Windows-Kernel-Network` TCP/UDP event payloads.
///
/// Supported opcodes:
/// - TX (Send): 10 (TCPv4), 26 (TCPv6), 42 (UDPv4), 58 (UDPv6)
/// - RX (Recv): 11 (TCPv4), 27 (TCPv6), 43 (UDPv4), 59 (UDPv6)
///
/// Both IPv4 and IPv6 layouts start with little-endian `PID: u32` (offset 0) and
/// `size: u32` (offset 4).
pub fn parse_kernel_network_event(opcode: u8, payload: &[u8]) -> Option<ParsedNetworkEvent> {
    let direction = match opcode {
        10 | 26 | 42 | 58 => NetworkDirection::Tx,
        11 | 27 | 43 | 59 => NetworkDirection::Rx,
        _ => return None,
    };

    if payload.len() < 8 {
        return None;
    }

    let pid = u32::from_le_bytes([payload[0], payload[1], payload[2], payload[3]]);
    let size = u32::from_le_bytes([payload[4], payload[5], payload[6], payload[7]]) as u64;
    if size == 0 {
        return None;
    }

    Some(ParsedNetworkEvent {
        pid,
        direction,
        size_bytes: size,
    })
}

/// Shared cumulative byte table updated by the ETW callback thread and read on poll ticks.
#[cfg(windows)]
#[derive(Default)]
struct EtwByteTable {
    per_pid: HashMap<u32, (u64, u64)>, // pid -> (rx_bytes, tx_bytes)
    events_recorded: u64,
}

#[cfg(windows)]
impl EtwByteTable {
    fn record(&mut self, event: ParsedNetworkEvent) {
        let entry = self.per_pid.entry(event.pid).or_insert((0, 0));
        match event.direction {
            NetworkDirection::Rx => entry.0 = entry.0.saturating_add(event.size_bytes),
            NetworkDirection::Tx => entry.1 = entry.1.saturating_add(event.size_bytes),
        }
        self.events_recorded = self.events_recorded.saturating_add(1);
    }

    fn has_events(&self) -> bool {
        self.events_recorded > 0
    }

    fn snapshot(&self) -> HashMap<u32, (u64, u64)> {
        self.per_pid.clone()
    }
}

#[cfg(windows)]
mod win_etw_impl {
    use super::*;
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::core::GUID;
    use windows_sys::Win32::Foundation::{ERROR_ALREADY_EXISTS, ERROR_SUCCESS};
    use windows_sys::Win32::System::Diagnostics::Etw::{
        CloseTrace, ControlTraceW, EnableTraceEx2, OpenTraceW, ProcessTrace, StartTraceW,
        CONTROLTRACE_HANDLE, ENABLE_TRACE_PARAMETERS, EVENT_CONTROL_CODE_ENABLE_PROVIDER,
        EVENT_RECORD, EVENT_TRACE_CONTROL_STOP, EVENT_TRACE_LOGFILEW, EVENT_TRACE_PROPERTIES,
        EVENT_TRACE_REAL_TIME_MODE, PROCESSTRACE_HANDLE, PROCESS_TRACE_MODE_EVENT_RECORD,
        PROCESS_TRACE_MODE_REAL_TIME, TRACE_LEVEL_INFORMATION, WNODE_FLAG_TRACED_GUID,
    };

    const SESSION_PREFIX: &str = "NetTrack-Kernel-Network";
    const INVALID_PROCESSTRACE_HANDLE: u64 = u64::MAX;

    fn instance_session_name() -> String {
        format!("{}-{}", SESSION_PREFIX, std::process::id())
    }

    /// Microsoft-Windows-Kernel-Network provider GUID
    /// `{7dd42a49-5329-4832-8dfd-43d979153a88}`
    const KERNEL_NETWORK_GUID: GUID = GUID {
        data1: 0x7dd42a49,
        data2: 0x5329,
        data3: 0x4832,
        data4: [0x8d, 0xfd, 0x43, 0xd9, 0x79, 0x15, 0x3a, 0x88],
    };

    fn to_wide_null(s: &str) -> Vec<u16> {
        OsStr::new(s)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    fn alloc_trace_properties(session_name_len_w: usize) -> Vec<u8> {
        let base_size = std::mem::size_of::<EVENT_TRACE_PROPERTIES>();
        let name_bytes = (session_name_len_w + 1) * std::mem::size_of::<u16>();
        let total = base_size + name_bytes;
        let mut buf = vec![0u8; total];
        unsafe {
            let props = &mut *(buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES);
            props.Wnode.BufferSize = total as u32;
            props.Wnode.Flags = WNODE_FLAG_TRACED_GUID;
            props.Wnode.ClientContext = 1; // QPC clock resolution
            props.LogFileMode = EVENT_TRACE_REAL_TIME_MODE;
            props.LoggerNameOffset = base_size as u32;
        }
        buf
    }

    unsafe extern "system" fn event_record_callback(record: *mut EVENT_RECORD) {
        use std::sync::atomic::AtomicU64;
        static LOGGED_EVENTS: AtomicU64 = AtomicU64::new(0);

        if record.is_null() {
            return;
        }
        let rec = &*record;
        let ctx = rec.UserContext as *const Mutex<EtwByteTable>;
        if ctx.is_null() {
            return;
        }
        let opcode = rec.EventHeader.EventDescriptor.Opcode;
        let data_len = rec.UserDataLength;
        let parsed = if !rec.UserData.is_null() && data_len >= 8 {
            let payload = std::slice::from_raw_parts(rec.UserData as *const u8, data_len as usize);
            parse_kernel_network_event(opcode, payload)
        } else {
            None
        };

        let seen = LOGGED_EVENTS.fetch_add(1, Ordering::Relaxed);
        if seen < 5 {
            log_event(
                LogCategory::Sampling,
                LogLevel::Info,
                format!(
                    "ETW sample #{}: opcode={}, user_data_len={}, parsed={:?}",
                    seen + 1,
                    opcode,
                    data_len,
                    parsed
                ),
            );
        }

        if let Some(ev) = parsed {
            if let Ok(mut table) = (*ctx).lock() {
                table.record(ev);
            }
        }
    }

    pub struct WindowsEtwCollector {
        active: Arc<AtomicBool>,
        table: Arc<Mutex<EtwByteTable>>,
        session_name: String,
        session_handle: u64,
        trace_handle: u64,
        worker: Option<JoinHandle<()>>,
    }

    // Handles are plain u64 tokens managed by Windows ETW APIs.
    unsafe impl Send for WindowsEtwCollector {}
    unsafe impl Sync for WindowsEtwCollector {}

    impl WindowsEtwCollector {
        /// Attempt to start an elevated ETW `Microsoft-Windows-Kernel-Network` session.
        /// Returns `None` if the process is not elevated or if ETW session setup fails.
        pub fn try_start() -> Option<Self> {
            if !super::super::windows::WindowsNetworkMonitor::is_process_elevated() {
                log_event(
                    LogCategory::Sampling,
                    LogLevel::Info,
                    "Process is not elevated; skipping ETW collector and using socket-table estimation",
                );
                return None;
            }

            let session_name = instance_session_name();
            let session_wide = to_wide_null(&session_name);
            let mut props_buf = alloc_trace_properties(session_wide.len());
            let mut session_handle = CONTROLTRACE_HANDLE { Value: 0 };

            let mut status = unsafe {
                StartTraceW(
                    &mut session_handle,
                    session_wide.as_ptr(),
                    props_buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES,
                )
            };

            // Clean up any stale session from an unclean previous exit and retry once
            if status == ERROR_ALREADY_EXISTS {
                let mut stop_buf = alloc_trace_properties(session_wide.len());
                unsafe {
                    let _ = ControlTraceW(
                        CONTROLTRACE_HANDLE { Value: 0 },
                        session_wide.as_ptr(),
                        stop_buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES,
                        EVENT_TRACE_CONTROL_STOP,
                    );
                }
                props_buf = alloc_trace_properties(session_wide.len());
                status = unsafe {
                    StartTraceW(
                        &mut session_handle,
                        session_wide.as_ptr(),
                        props_buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES,
                    )
                };
            }

            if status != ERROR_SUCCESS {
                log_event(
                    LogCategory::Sampling,
                    LogLevel::Warn,
                    format!(
                        "StartTraceW failed with error {}; falling back to socket-table estimation",
                        status
                    ),
                );
                return None;
            }

            let enable_params = ENABLE_TRACE_PARAMETERS {
                Version: 2,
                EnableProperty: 0,
                ControlFlags: 0,
                SourceId: GUID {
                    data1: 0,
                    data2: 0,
                    data3: 0,
                    data4: [0; 8],
                },
                EnableFilterDesc: std::ptr::null_mut(),
                FilterDescCount: 0,
            };

            let enable_status = unsafe {
                EnableTraceEx2(
                    session_handle,
                    &KERNEL_NETWORK_GUID,
                    EVENT_CONTROL_CODE_ENABLE_PROVIDER,
                    TRACE_LEVEL_INFORMATION as u8,
                    0,
                    0,
                    0,
                    &enable_params,
                )
            };

            if enable_status != ERROR_SUCCESS {
                log_event(
                    LogCategory::Sampling,
                    LogLevel::Warn,
                    format!(
                        "EnableTraceEx2 failed with error {}; stopping ETW session",
                        enable_status
                    ),
                );
                let mut stop_buf = alloc_trace_properties(session_wide.len());
                unsafe {
                    let _ = ControlTraceW(
                        session_handle,
                        session_wide.as_ptr(),
                        stop_buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES,
                        EVENT_TRACE_CONTROL_STOP,
                    );
                }
                return None;
            }

            let table = Arc::new(Mutex::new(EtwByteTable::default()));
            let active = Arc::new(AtomicBool::new(true));

            let mut logfile: EVENT_TRACE_LOGFILEW = unsafe { std::mem::zeroed() };
            let mut logger_name = to_wide_null(&session_name);
            logfile.LoggerName = logger_name.as_mut_ptr();
            logfile.Anonymous1.ProcessTraceMode =
                PROCESS_TRACE_MODE_REAL_TIME | PROCESS_TRACE_MODE_EVENT_RECORD;
            logfile.Anonymous2.EventRecordCallback = Some(event_record_callback);
            logfile.Context = Arc::as_ptr(&table) as *mut _;

            let trace_handle = unsafe { OpenTraceW(&mut logfile) };
            if trace_handle.Value == INVALID_PROCESSTRACE_HANDLE {
                log_event(
                    LogCategory::Sampling,
                    LogLevel::Warn,
                    "OpenTraceW failed; stopping ETW session",
                );
                let mut stop_buf = alloc_trace_properties(session_wide.len());
                unsafe {
                    let _ = ControlTraceW(
                        session_handle,
                        session_wide.as_ptr(),
                        stop_buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES,
                        EVENT_TRACE_CONTROL_STOP,
                    );
                }
                return None;
            }

            let active_worker = Arc::clone(&active);
            let trace_handle_val = trace_handle.Value;
            let worker = thread::Builder::new()
                .name("nettrack-etw-consumer".to_string())
                .spawn(move || {
                    let mut handle = PROCESSTRACE_HANDLE {
                        Value: trace_handle_val,
                    };
                    let res = unsafe {
                        ProcessTrace(&mut handle, 1, std::ptr::null(), std::ptr::null())
                    };
                    active_worker.store(false, Ordering::SeqCst);
                    if res != ERROR_SUCCESS {
                        log_event(
                            LogCategory::Sampling,
                            LogLevel::Info,
                            format!("ETW ProcessTrace exited with status {}", res),
                        );
                    }
                })
                .ok();

            if worker.is_none() {
                unsafe {
                    let _ = CloseTrace(trace_handle);
                    let mut stop_buf = alloc_trace_properties(session_wide.len());
                    let _ = ControlTraceW(
                        session_handle,
                        session_wide.as_ptr(),
                        stop_buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES,
                        EVENT_TRACE_CONTROL_STOP,
                    );
                }
                return None;
            }

            log_event(
                LogCategory::Sampling,
                LogLevel::Info,
                "Windows ETW kernel network session started (per-PID byte counters active)",
            );

            Some(Self {
                active,
                table,
                session_name,
                session_handle: session_handle.Value,
                trace_handle: trace_handle_val,
                worker,
            })
        }

        pub fn is_active(&self) -> bool {
            self.active.load(Ordering::Relaxed)
        }

        /// Returns true only after at least one valid TCP/UDP byte event has been captured.
        pub fn has_events(&self) -> bool {
            self.table
                .lock()
                .map(|t| t.has_events())
                .unwrap_or(false)
        }

        /// Return cumulative (rx_bytes, tx_bytes) captured per PID since session start.
        pub fn snapshot_per_pid(&self) -> HashMap<u32, (u64, u64)> {
            self.table
                .lock()
                .map(|t| t.snapshot())
                .unwrap_or_default()
        }

        pub fn stop(&mut self) {
            if !self.active.swap(false, Ordering::SeqCst) && self.worker.is_none() {
                return;
            }
            let session_wide = to_wide_null(&self.session_name);
            let mut stop_buf = alloc_trace_properties(session_wide.len());
            unsafe {
                let _ = ControlTraceW(
                    CONTROLTRACE_HANDLE {
                        Value: self.session_handle,
                    },
                    session_wide.as_ptr(),
                    stop_buf.as_mut_ptr() as *mut EVENT_TRACE_PROPERTIES,
                    EVENT_TRACE_CONTROL_STOP,
                );
                let _ = CloseTrace(PROCESSTRACE_HANDLE {
                    Value: self.trace_handle,
                });
            }
            if let Some(handle) = self.worker.take() {
                let _ = handle.join();
            }
        }
    }

    impl Drop for WindowsEtwCollector {
        fn drop(&mut self) {
            self.stop();
        }
    }
}

#[cfg(windows)]
pub use win_etw_impl::WindowsEtwCollector;
