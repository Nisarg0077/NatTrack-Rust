use std::fs::File;
use std::io::Write;
use std::path::Path;

use chrono::Local;

use crate::models::{AppUsage, ExportFormat, ExportRecord};

pub struct Exporter;

impl Exporter {
    /// Format raw bytes to a human-friendly string (e.g., "1.45 GB", "320.1 MB", "12.4 KB")
    pub fn format_bytes(bytes: u64) -> String {
        const KB: f64 = 1024.0;
        const MB: f64 = 1024.0 * 1024.0;
        const GB: f64 = 1024.0 * 1024.0 * 1024.0;
        const TB: f64 = 1024.0 * 1024.0 * 1024.0 * 1024.0;

        let b = bytes as f64;
        if b >= TB {
            format!("{:.2} TB", b / TB)
        } else if b >= GB {
            format!("{:.2} GB", b / GB)
        } else if b >= MB {
            format!("{:.2} MB", b / MB)
        } else if b >= KB {
            format!("{:.2} KB", b / KB)
        } else {
            format!("{} B", bytes)
        }
    }

    /// Generate clean CSV report
    pub fn generate_csv(
        apps: &[AppUsage],
        date_range_label: &str,
        system_rx: u64,
        system_tx: u64,
    ) -> String {
        let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        let total_combined = system_rx.saturating_add(system_tx);

        let mut out = String::new();
        out.push_str("# NetTrack Network Telemetry Report\n");
        out.push_str(&format!("# Generated At,{}\n", now));
        out.push_str(&format!("# Time Period,{}\n", date_range_label));
        out.push_str(&format!(
            "# Total Download,{} ({} bytes)\n",
            Self::format_bytes(system_rx),
            system_rx
        ));
        out.push_str(&format!(
            "# Total Upload,{} ({} bytes)\n",
            Self::format_bytes(system_tx),
            system_tx
        ));
        out.push_str(&format!(
            "# Total Combined,{} ({} bytes)\n",
            Self::format_bytes(total_combined),
            total_combined
        ));
        out.push_str("\n");
        out.push_str("App Name,Identifier,Download (RX),Upload (TX),Total Usage,Download Bytes,Upload Bytes,Total Bytes,Share (%)\n");

        for app in apps {
            let share = if total_combined > 0 {
                (app.total_bytes as f64 / total_combined as f64) * 100.0
            } else {
                0.0
            };

            let safe_name = csv_escape(&app.app_name);
            let safe_pkg = csv_escape(&app.package_name);

            out.push_str(&format!(
                "\"{}\",\"{}\",\"{}\",\"{}\",\"{}\",{},{},{},{:.2}%\n",
                safe_name,
                safe_pkg,
                Self::format_bytes(app.rx_bytes),
                Self::format_bytes(app.tx_bytes),
                Self::format_bytes(app.total_bytes),
                app.rx_bytes,
                app.tx_bytes,
                app.total_bytes,
                share
            ));
        }

        out
    }

    /// Generate Microsoft Excel SpreadsheetML (.xlsx compatible XML) with styled headers
    pub fn generate_excel_xml(
        apps: &[AppUsage],
        date_range_label: &str,
        system_rx: u64,
        system_tx: u64,
    ) -> String {
        let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        let total_combined = system_rx.saturating_add(system_tx);

        let mut xml = String::new();
        xml.push_str(r##"<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#000000"/>
  </Style>
  <Style ss:ID="HeaderTitle">
   <Font ss:FontName="Segoe UI" ss:Size="16" ss:Bold="1" ss:Color="#007AFF"/>
  </Style>
  <Style ss:ID="MetaLabel">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1" ss:Color="#555555"/>
  </Style>
  <Style ss:ID="ColHeader">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#007AFF" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center"/>
  </Style>
  <Style ss:ID="TotalRow">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1" ss:Color="#000000"/>
   <Interior ss:Color="#E5F1FF" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="NetTrack Telemetry">
  <Table>
   <Column ss:Width="180"/>
   <Column ss:Width="160"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Column ss:Width="120"/>
   <Column ss:Width="90"/>
   <Row>
    <Cell ss:StyleID="HeaderTitle"><Data ss:Type="String">NetTrack Telemetry Report</Data></Cell>
   </Row>
   <Row>
    <Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Generated At:</Data></Cell>
    <Cell><Data ss:Type="String">"##);
        xml.push_str(&now);
        xml.push_str(r##"</Data></Cell>
   </Row>
   <Row>
    <Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Date Range:</Data></Cell>
    <Cell><Data ss:Type="String">"##);
        xml.push_str(&xml_escape(date_range_label));
        xml.push_str(r##"</Data></Cell>
   </Row>
   <Row>
    <Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Total Download (RX):</Data></Cell>
    <Cell><Data ss:Type="String">"##);
        xml.push_str(&Self::format_bytes(system_rx));
        xml.push_str(r##"</Data></Cell>
   </Row>
   <Row>
    <Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Total Upload (TX):</Data></Cell>
    <Cell><Data ss:Type="String">"##);
        xml.push_str(&Self::format_bytes(system_tx));
        xml.push_str(r##"</Data></Cell>
   </Row>
   <Row>
    <Cell ss:StyleID="MetaLabel"><Data ss:Type="String">Total Combined:</Data></Cell>
    <Cell><Data ss:Type="String">"##);
        xml.push_str(&Self::format_bytes(total_combined));
        xml.push_str(r##"</Data></Cell>
   </Row>
   <Row/>
   <Row>
    <Cell ss:StyleID="ColHeader"><Data ss:Type="String">App Name</Data></Cell>
    <Cell ss:StyleID="ColHeader"><Data ss:Type="String">Identifier</Data></Cell>
    <Cell ss:StyleID="ColHeader"><Data ss:Type="String">Download</Data></Cell>
    <Cell ss:StyleID="ColHeader"><Data ss:Type="String">Upload</Data></Cell>
    <Cell ss:StyleID="ColHeader"><Data ss:Type="String">Total Usage</Data></Cell>
    <Cell ss:StyleID="ColHeader"><Data ss:Type="String">Share (%)</Data></Cell>
   </Row>
"##);

        for app in apps {
            let share = if total_combined > 0 {
                (app.total_bytes as f64 / total_combined as f64) * 100.0
            } else {
                0.0
            };

            xml.push_str("   <Row>\n");
            xml.push_str(&format!("    <Cell><Data ss:Type=\"String\">{}</Data></Cell>\n", xml_escape(&app.app_name)));
            xml.push_str(&format!("    <Cell><Data ss:Type=\"String\">{}</Data></Cell>\n", xml_escape(&app.package_name)));
            xml.push_str(&format!("    <Cell><Data ss:Type=\"String\">{}</Data></Cell>\n", Self::format_bytes(app.rx_bytes)));
            xml.push_str(&format!("    <Cell><Data ss:Type=\"String\">{}</Data></Cell>\n", Self::format_bytes(app.tx_bytes)));
            xml.push_str(&format!("    <Cell><Data ss:Type=\"String\">{}</Data></Cell>\n", Self::format_bytes(app.total_bytes)));
            xml.push_str(&format!("    <Cell><Data ss:Type=\"String\">{:.2}%</Data></Cell>\n", share));
            xml.push_str("   </Row>\n");
        }

        // Summary Total Row
        xml.push_str("   <Row>\n");
        xml.push_str("    <Cell ss:StyleID=\"TotalRow\"><Data ss:Type=\"String\">TOTAL</Data></Cell>\n");
        xml.push_str("    <Cell ss:StyleID=\"TotalRow\"><Data ss:Type=\"String\">All Applications</Data></Cell>\n");
        xml.push_str(&format!("    <Cell ss:StyleID=\"TotalRow\"><Data ss:Type=\"String\">{}</Data></Cell>\n", Self::format_bytes(system_rx)));
        xml.push_str(&format!("    <Cell ss:StyleID=\"TotalRow\"><Data ss:Type=\"String\">{}</Data></Cell>\n", Self::format_bytes(system_tx)));
        xml.push_str(&format!("    <Cell ss:StyleID=\"TotalRow\"><Data ss:Type=\"String\">{}</Data></Cell>\n", Self::format_bytes(total_combined)));
        xml.push_str("    <Cell ss:StyleID=\"TotalRow\"><Data ss:Type=\"String\">100.00%</Data></Cell>\n");
        xml.push_str("   </Row>\n");

        xml.push_str(r##"  </Table>
 </Worksheet>
</Workbook>"##);

        xml
    }

    /// Export to file on disk and return an ExportRecord
    pub fn export_to_file(
        output_dir: &Path,
        format: ExportFormat,
        apps: &[AppUsage],
        date_range_label: &str,
        system_rx: u64,
        system_tx: u64,
    ) -> Result<ExportRecord, String> {
        let now = Local::now();
        let timestamp = now.format("%Y%m%d_%H%M%S_%3f").to_string();
        let ext = match format {
            ExportFormat::Csv => "csv",
            ExportFormat::Xlsx => "xls", // Standard XML SpreadsheetML supported across Excel/Sheets
        };

        let file_name = format!("NetTrack_Report_{}.{}", timestamp, ext);
        let file_path = output_dir.join(&file_name);

        let content = match format {
            ExportFormat::Csv => Self::generate_csv(apps, date_range_label, system_rx, system_tx),
            ExportFormat::Xlsx => Self::generate_excel_xml(apps, date_range_label, system_rx, system_tx),
        };

        let mut file = File::create(&file_path)
            .map_err(|e| format!("Failed to create export file: {}", e))?;
        file.write_all(content.as_bytes())
            .map_err(|e| format!("Failed to write export content: {}", e))?;

        let size_bytes = content.len() as u64;
        let id = format!("exp_{}", timestamp);

        Ok(ExportRecord {
            id,
            file_name,
            file_path: file_path.to_string_lossy().to_string(),
            format,
            created_at: now.format("%Y-%m-%d %H:%M:%S").to_string(),
            size_bytes,
            record_count: apps.len(),
            date_range: date_range_label.to_string(),
        })
    }
}

fn csv_escape(input: &str) -> String {
    let trimmed = input.trim_start();
    let neutralized = if trimmed.starts_with(['=', '+', '-', '@'])
        || input.starts_with(['\t', '\r'])
    {
        format!("'{}", input)
    } else {
        input.to_string()
    };
    neutralized.replace('"', "\"\"")
}

fn xml_escape(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}
