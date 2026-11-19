use tauri::State;
use nettrack_core::models::{AppUsage, DateRangeFilter};
use crate::services::TelemetryService;

#[tauri::command]
pub fn get_apps(filter: Option<String>, service: State<'_, TelemetryService>) -> Vec<AppUsage> {
    let f = match filter.as_deref() {
        Some("yesterday") => DateRangeFilter::Yesterday,
        Some("7d") => DateRangeFilter::Last7Days,
        Some("30d") => DateRangeFilter::Last30Days,
        _ => DateRangeFilter::Today,
    };
    service.get_apps(&f)
}

#[tauri::command]
pub fn get_app_trend(package: String, service: State<'_, TelemetryService>) -> Vec<u64> {
    service.get_app_trend(&package)
}
