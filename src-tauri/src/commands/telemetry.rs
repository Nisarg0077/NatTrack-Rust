use tauri::State;
use nettrack_core::models::{
    DailyTelemetry, DashboardPayload, DateRangeFilter, QuotaAlertStatus, RealtimeSpeed,
};
use crate::errors::AppResult;
use crate::services::TelemetryService;

#[tauri::command]
pub fn get_dashboard(service: State<'_, TelemetryService>) -> DashboardPayload {
    service.get_dashboard()
}

#[tauri::command]
pub fn get_telemetry_summary(
    filter: String,
    service: State<'_, TelemetryService>,
) -> DailyTelemetry {
    let f = match filter.as_str() {
        "yesterday" => DateRangeFilter::Yesterday,
        "7d" => DateRangeFilter::Last7Days,
        "30d" => DateRangeFilter::Last30Days,
        _ => DateRangeFilter::Today,
    };
    service.get_telemetry_summary(&f)
}

#[tauri::command]
pub fn get_realtime(service: State<'_, TelemetryService>) -> RealtimeSpeed {
    service.get_realtime_speed()
}

#[tauri::command]
pub fn refresh_telemetry(service: State<'_, TelemetryService>) -> AppResult<DashboardPayload> {
    service.sample_once()
}

#[tauri::command]
pub fn check_quota_alert(service: State<'_, TelemetryService>) -> Option<QuotaAlertStatus> {
    service.check_quota_alert()
}

#[cfg(target_os = "windows")]
fn escape_xml_and_ps(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "''")
}

#[tauri::command]
pub fn send_os_notification(
    #[allow(unused_variables)] title: String,
    #[allow(unused_variables)] body: String,
) -> AppResult<()> {
    #[cfg(target_os = "windows")]
    {
        let safe_title = escape_xml_and_ps(&title);
        let safe_body = escape_xml_and_ps(&body);
        let ps_script = format!(
            "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; \
             [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; \
             $xml = New-Object Windows.Data.Xml.Dom.XmlDocument; \
             $xml.LoadXml('<toast><visual><binding template=\"ToastText02\"><text id=\"1\">{}</text><text id=\"2\">{}</text></binding></visual></toast>'); \
             $toast = [Windows.UI.Notifications.ToastNotification]::new($xml); \
             [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('NetTrack').Show($toast);",
            safe_title, safe_body
        );
        std::thread::spawn(move || {
            let _ = std::process::Command::new("powershell")
                .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &ps_script])
                .output();
        });
    }
    Ok(())
}
