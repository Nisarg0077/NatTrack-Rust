use serde::Serialize;
use thiserror::Error;

/// Structured, strongly-typed application errors exposed across the Tauri IPC boundary
#[derive(Debug, Error, Serialize)]
#[serde(tag = "type", content = "message")]
pub enum AppError {
    #[error("Telemetry error: {0}")]
    Telemetry(String),

    #[error("Export error: {0}")]
    Export(String),

    #[error("Storage error: {0}")]
    Storage(String),

    #[error("Invalid parameter: {0}")]
    InvalidParameter(String),

    #[error("Platform integration error: {0}")]
    Platform(String),

    #[error("Internal error: {0}")]
    Internal(String),
}

impl From<String> for AppError {
    fn from(s: String) -> Self {
        AppError::Internal(s)
    }
}

impl From<&str> for AppError {
    fn from(s: &str) -> Self {
        AppError::Internal(s.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
