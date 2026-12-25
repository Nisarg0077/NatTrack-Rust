use chrono::Local;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::{Mutex, OnceLock};

const MAX_RECENT_LOGS: usize = 100;

/// Subsystem categories for structured telemetry logging
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LogCategory {
    Sampling,
    Storage,
    Export,
    Permissions,
    Lifecycle,
    Update,
}

impl LogCategory {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Sampling => "sampling",
            Self::Storage => "storage",
            Self::Export => "export",
            Self::Permissions => "permissions",
            Self::Lifecycle => "lifecycle",
            Self::Update => "update",
        }
    }
}

/// Severity levels for structured telemetry logging
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LogLevel {
    Info,
    Warn,
    Error,
}

impl LogLevel {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Info => "info",
            Self::Warn => "warn",
            Self::Error => "error",
        }
    }
}

/// Structured diagnostic log entry stored in the bounded in-memory ring buffer
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosticLogEntry {
    pub timestamp_millis: i64,
    pub category: LogCategory,
    pub level: LogLevel,
    pub message: String,
}

fn log_buffer() -> &'static Mutex<VecDeque<DiagnosticLogEntry>> {
    static BUFFER: OnceLock<Mutex<VecDeque<DiagnosticLogEntry>>> = OnceLock::new();
    BUFFER.get_or_init(|| Mutex::new(VecDeque::with_capacity(MAX_RECENT_LOGS)))
}

/// Record a structured diagnostic event and emit it to stderr for Warn/Error levels
pub fn log_event(category: LogCategory, level: LogLevel, message: impl Into<String>) {
    let message = message.into();
    let entry = DiagnosticLogEntry {
        timestamp_millis: Local::now().timestamp_millis(),
        category,
        level,
        message: message.clone(),
    };

    if matches!(level, LogLevel::Warn | LogLevel::Error) {
        eprintln!(
            "[nettrack][category={}][level={}] {}",
            category.as_str(),
            level.as_str(),
            message
        );
    }

    if let Ok(mut buf) = log_buffer().lock() {
        if buf.len() >= MAX_RECENT_LOGS {
            buf.pop_front();
        }
        buf.push_back(entry);
    }
}

/// Return recent structured log entries (oldest first)
pub fn get_recent_logs() -> Vec<DiagnosticLogEntry> {
    log_buffer()
        .lock()
        .map(|buf| buf.iter().cloned().collect())
        .unwrap_or_default()
}
