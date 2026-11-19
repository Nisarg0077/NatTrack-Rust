use tauri::State;
use nettrack_core::models::{DashboardPayload, RealtimeSpeed};
use crate::errors::AppResult;
use crate::services::TelemetryService;

#[tauri::command]
pub fn get_dashboard(service: State<'_, TelemetryService>) -> DashboardPayload {
    service.get_dashboard()
}

#[tauri::command]
pub fn get_realtime(service: State<'_, TelemetryService>) -> RealtimeSpeed {
    service.get_realtime_speed()
}

#[tauri::command]
pub fn refresh_telemetry(service: State<'_, TelemetryService>) -> AppResult<DashboardPayload> {
    service.sample_once()
}
