use tauri::State;
use nettrack_core::models::{DateRangeFilter, ExportFormat, ExportRecord};
use crate::errors::AppResult;
use crate::services::TelemetryService;

#[tauri::command]
pub fn export_report(
    format: String,
    filter: Option<String>,
    service: State<'_, TelemetryService>,
) -> AppResult<ExportRecord> {
    let fmt = match format.to_lowercase().as_str() {
        "csv" => ExportFormat::Csv,
        _ => ExportFormat::Xlsx,
    };
    let f = match filter.as_deref() {
        Some("yesterday") => DateRangeFilter::Yesterday,
        Some("7d") => DateRangeFilter::Last7Days,
        Some("30d") => DateRangeFilter::Last30Days,
        _ => DateRangeFilter::Today,
    };
    service.export_report(fmt, f, None)
}

#[tauri::command]
pub fn get_export_history(service: State<'_, TelemetryService>) -> Vec<ExportRecord> {
    service.get_export_history()
}
