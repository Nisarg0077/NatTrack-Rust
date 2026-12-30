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

    /// Generate a genuine ECMA-376 / ISO-29500 OOXML Excel workbook (.xlsx)
    /// compatible with modern Excel 365, Google Sheets, Apple Numbers, LibreOffice, and mobile apps.
    pub fn generate_xlsx(
        apps: &[AppUsage],
        date_range_label: &str,
        system_rx: u64,
        system_tx: u64,
    ) -> Vec<u8> {
        let now = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        let total_combined = system_rx.saturating_add(system_tx);

        let content_types = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>"#;

        let root_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>"#;

        let workbook_xml = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="NetTrack Telemetry" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>"#;

        let workbook_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>"#;

        let styles_xml = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF111827"/><name val="Segoe UI"/></font>
    <font><b/><sz val="15"/><color rgb="FF005FB8"/><name val="Segoe UI"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>
    <font><b/><sz val="11"/><color rgb="FF111827"/><name val="Segoe UI"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF005FB8"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE5F1FF"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left/><right/>
      <top style="thin"><color rgb="FFD1D5DB"/></top>
      <bottom style="thin"><color rgb="FFD1D5DB"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>"#;

        let mut sheet = String::from(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="28" customWidth="1"/>
    <col min="2" max="2" width="32" customWidth="1"/>
    <col min="3" max="3" width="16" customWidth="1"/>
    <col min="4" max="4" width="16" customWidth="1"/>
    <col min="5" max="5" width="16" customWidth="1"/>
    <col min="6" max="6" width="16" customWidth="1"/>
    <col min="7" max="7" width="16" customWidth="1"/>
    <col min="8" max="8" width="16" customWidth="1"/>
    <col min="9" max="9" width="12" customWidth="1"/>
  </cols>
  <sheetData>
"#,
        );

        let push_str_row = |out: &mut String, row_num: usize, cols: &[(char, &str, u32)]| {
            out.push_str(&format!("    <row r=\"{}\">", row_num));
            for (col, val, style) in cols {
                out.push_str(&format!(
                    "<c r=\"{}{}\" s=\"{}\" t=\"inlineStr\"><is><t>{}</t></is></c>",
                    col,
                    row_num,
                    style,
                    xml_escape(val)
                ));
            }
            out.push_str("</row>\n");
        };

        push_str_row(&mut sheet, 1, &[('A', "NetTrack Telemetry Report", 1)]);
        push_str_row(&mut sheet, 2, &[('A', "Generated At:", 2), ('B', &now, 0)]);
        push_str_row(&mut sheet, 3, &[('A', "Date Range:", 2), ('B', date_range_label, 0)]);
        push_str_row(
            &mut sheet,
            4,
            &[('A', "Total Download (RX):", 2), ('B', &Self::format_bytes(system_rx), 0)],
        );
        push_str_row(
            &mut sheet,
            5,
            &[('A', "Total Upload (TX):", 2), ('B', &Self::format_bytes(system_tx), 0)],
        );
        push_str_row(
            &mut sheet,
            6,
            &[('A', "Total Combined:", 2), ('B', &Self::format_bytes(total_combined), 0)],
        );

        // Header row (Row 8)
        push_str_row(
            &mut sheet,
            8,
            &[
                ('A', "App Name", 3),
                ('B', "Identifier", 3),
                ('C', "Download", 3),
                ('D', "Upload", 3),
                ('E', "Total Usage", 3),
                ('F', "Download Bytes", 3),
                ('G', "Upload Bytes", 3),
                ('H', "Total Bytes", 3),
                ('I', "Share (%)", 3),
            ],
        );

        let mut row_num = 9usize;
        let mut attributed_rx = 0u64;
        let mut attributed_tx = 0u64;
        for app in apps {
            attributed_rx = attributed_rx.saturating_add(app.rx_bytes);
            attributed_tx = attributed_tx.saturating_add(app.tx_bytes);
            let share_ratio = if total_combined > 0 {
                app.total_bytes as f64 / total_combined as f64
            } else {
                0.0
            };
            let safe_name = neutralize_formula(&app.app_name);
            let safe_pkg = neutralize_formula(&app.package_name);
            sheet.push_str(&format!(
                "    <row r=\"{r}\">\
<c r=\"A{r}\" t=\"inlineStr\"><is><t>{name}</t></is></c>\
<c r=\"B{r}\" t=\"inlineStr\"><is><t>{pkg}</t></is></c>\
<c r=\"C{r}\" t=\"inlineStr\"><is><t>{rx_h}</t></is></c>\
<c r=\"D{r}\" t=\"inlineStr\"><is><t>{tx_h}</t></is></c>\
<c r=\"E{r}\" t=\"inlineStr\"><is><t>{tot_h}</t></is></c>\
<c r=\"F{r}\" s=\"5\" t=\"n\"><v>{rx}</v></c>\
<c r=\"G{r}\" s=\"5\" t=\"n\"><v>{tx}</v></c>\
<c r=\"H{r}\" s=\"5\" t=\"n\"><v>{tot}</v></c>\
<c r=\"I{r}\" s=\"6\" t=\"n\"><v>{share:.6}</v></c>\
</row>\n",
                r = row_num,
                name = xml_escape(&safe_name),
                pkg = xml_escape(&safe_pkg),
                rx_h = Self::format_bytes(app.rx_bytes),
                tx_h = Self::format_bytes(app.tx_bytes),
                tot_h = Self::format_bytes(app.total_bytes),
                rx = app.rx_bytes,
                tx = app.tx_bytes,
                tot = app.total_bytes,
                share = share_ratio,
            ));
            row_num += 1;
        }

        // Explicitly show unattributed traffic so per-app shares + unattributed reconcile to system total
        let unattr_rx = system_rx.saturating_sub(attributed_rx);
        let unattr_tx = system_tx.saturating_sub(attributed_tx);
        let unattr_total = unattr_rx.saturating_add(unattr_tx);
        if unattr_total > 0 {
            let unattr_share = if total_combined > 0 {
                unattr_total as f64 / total_combined as f64
            } else {
                0.0
            };
            sheet.push_str(&format!(
                "    <row r=\"{r}\">\
<c r=\"A{r}\" t=\"inlineStr\"><is><t>Unattributed / Other Traffic</t></is></c>\
<c r=\"B{r}\" t=\"inlineStr\"><is><t>system-unattributed</t></is></c>\
<c r=\"C{r}\" t=\"inlineStr\"><is><t>{rx_h}</t></is></c>\
<c r=\"D{r}\" t=\"inlineStr\"><is><t>{tx_h}</t></is></c>\
<c r=\"E{r}\" t=\"inlineStr\"><is><t>{tot_h}</t></is></c>\
<c r=\"F{r}\" s=\"5\" t=\"n\"><v>{rx}</v></c>\
<c r=\"G{r}\" s=\"5\" t=\"n\"><v>{tx}</v></c>\
<c r=\"H{r}\" s=\"5\" t=\"n\"><v>{tot}</v></c>\
<c r=\"I{r}\" s=\"6\" t=\"n\"><v>{share:.6}</v></c>\
</row>\n",
                r = row_num,
                rx_h = Self::format_bytes(unattr_rx),
                tx_h = Self::format_bytes(unattr_tx),
                tot_h = Self::format_bytes(unattr_total),
                rx = unattr_rx,
                tx = unattr_tx,
                tot = unattr_total,
                share = unattr_share,
            ));
            row_num += 1;
        }

        // Total Summary Row
        sheet.push_str(&format!(
            "    <row r=\"{r}\">\
<c r=\"A{r}\" s=\"4\" t=\"inlineStr\"><is><t>TOTAL</t></is></c>\
<c r=\"B{r}\" s=\"4\" t=\"inlineStr\"><is><t>All Applications</t></is></c>\
<c r=\"C{r}\" s=\"4\" t=\"inlineStr\"><is><t>{rx_h}</t></is></c>\
<c r=\"D{r}\" s=\"4\" t=\"inlineStr\"><is><t>{tx_h}</t></is></c>\
<c r=\"E{r}\" s=\"4\" t=\"inlineStr\"><is><t>{tot_h}</t></is></c>\
<c r=\"F{r}\" s=\"4\" t=\"n\"><v>{rx}</v></c>\
<c r=\"G{r}\" s=\"4\" t=\"n\"><v>{tx}</v></c>\
<c r=\"H{r}\" s=\"4\" t=\"n\"><v>{tot}</v></c>\
<c r=\"I{r}\" s=\"4\" t=\"inlineStr\"><is><t>100.00%</t></is></c>\
</row>\n",
            r = row_num,
            rx_h = Self::format_bytes(system_rx),
            tx_h = Self::format_bytes(system_tx),
            tot_h = Self::format_bytes(total_combined),
            rx = system_rx,
            tx = system_tx,
            tot = total_combined,
        ));

        sheet.push_str("  </sheetData>\n</worksheet>");

        build_zip(&[
            ("[Content_Types].xml", content_types.as_bytes()),
            ("_rels/.rels", root_rels.as_bytes()),
            ("xl/workbook.xml", workbook_xml.as_bytes()),
            ("xl/_rels/workbook.xml.rels", workbook_rels.as_bytes()),
            ("xl/styles.xml", styles_xml.as_bytes()),
            ("xl/worksheets/sheet1.xml", sheet.as_bytes()),
        ])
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
            ExportFormat::Xlsx => "xlsx", // Genuine ECMA-376 OOXML workbook
        };

        let file_name = format!("NetTrack_Report_{}.{}", timestamp, ext);
        let file_path = output_dir.join(&file_name);

        let bytes = match format {
            ExportFormat::Csv => {
                Self::generate_csv(apps, date_range_label, system_rx, system_tx).into_bytes()
            }
            ExportFormat::Xlsx => {
                let data = Self::generate_xlsx(apps, date_range_label, system_rx, system_tx);
                if data.len() > u32::MAX as usize {
                    return Err("Export archive exceeds ZIP32 4 GiB limit".to_string());
                }
                data
            }
        };

        let mut file = File::create(&file_path)
            .map_err(|e| format!("Failed to create export file: {}", e))?;
        file.write_all(&bytes)
            .map_err(|e| format!("Failed to write export content: {}", e))?;

        let size_bytes = bytes.len() as u64;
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

fn neutralize_formula(input: &str) -> String {
    let trimmed = input.trim_start();
    if trimmed.starts_with(['=', '+', '-', '@']) || input.starts_with(['\t', '\r']) {
        format!("'{}", input)
    } else {
        input.to_string()
    }
}

fn csv_escape(input: &str) -> String {
    neutralize_formula(input).replace('"', "\"\"")
}

fn strip_xml_control_chars(input: &str) -> String {
    input
        .chars()
        .filter(|&c| {
            let code = c as u32;
            c == '\t' || c == '\n' || c == '\r' || (code >= 0x20 && code != 0xFFFE && code != 0xFFFF)
        })
        .collect()
}

fn xml_escape(input: &str) -> String {
    strip_xml_control_chars(input)
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

/// IEEE 802.3 CRC-32 checksum used by ZIP archives.
fn crc32(data: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    for &byte in data {
        crc ^= byte as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }
    !crc
}

/// Zero-dependency pure-Rust ZIP builder (STORE method 0, UTF-8 filenames) for OOXML `.xlsx`.
fn build_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
    build_zip_checked(entries).expect("OOXML archive exceeded ZIP32 bounds")
}

fn build_zip_checked(entries: &[(&str, &[u8])]) -> Result<Vec<u8>, String> {
    if entries.len() > u16::MAX as usize {
        return Err("Too many entries for ZIP32 archive".to_string());
    }
    let mut out = Vec::new();
    let mut central_dir = Vec::new();

    for &(name, data) in entries {
        let name_bytes = name.as_bytes();
        let name_len = u16::try_from(name_bytes.len())
            .map_err(|_| format!("ZIP entry name too long: {}", name))?;
        let offset = u32::try_from(out.len())
            .map_err(|_| "ZIP32 offset overflow (>4 GiB)".to_string())?;
        let size = u32::try_from(data.len())
            .map_err(|_| format!("ZIP entry exceeds 4 GiB: {}", name))?;
        let checksum = crc32(data);

        // Local file header
        out.extend_from_slice(&0x0403_4B50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes()); // version needed
        out.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 flag
        out.extend_from_slice(&0u16.to_le_bytes()); // STORE (no compression)
        out.extend_from_slice(&0u16.to_le_bytes()); // mod time
        out.extend_from_slice(&0u16.to_le_bytes()); // mod date
        out.extend_from_slice(&checksum.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes());
        out.extend_from_slice(&name_len.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // extra len
        out.extend_from_slice(name_bytes);
        out.extend_from_slice(data);

        // Central directory header
        central_dir.extend_from_slice(&0x0201_4B50u32.to_le_bytes());
        central_dir.extend_from_slice(&20u16.to_le_bytes()); // version made by
        central_dir.extend_from_slice(&20u16.to_le_bytes()); // version needed
        central_dir.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 flag
        central_dir.extend_from_slice(&0u16.to_le_bytes()); // STORE
        central_dir.extend_from_slice(&0u16.to_le_bytes()); // mod time
        central_dir.extend_from_slice(&0u16.to_le_bytes()); // mod date
        central_dir.extend_from_slice(&checksum.to_le_bytes());
        central_dir.extend_from_slice(&size.to_le_bytes());
        central_dir.extend_from_slice(&size.to_le_bytes());
        central_dir.extend_from_slice(&name_len.to_le_bytes());
        central_dir.extend_from_slice(&0u16.to_le_bytes()); // extra len
        central_dir.extend_from_slice(&0u16.to_le_bytes()); // comment len
        central_dir.extend_from_slice(&0u16.to_le_bytes()); // disk start
        central_dir.extend_from_slice(&0u16.to_le_bytes()); // internal attrs
        central_dir.extend_from_slice(&0u32.to_le_bytes()); // external attrs
        central_dir.extend_from_slice(&offset.to_le_bytes());
        central_dir.extend_from_slice(name_bytes);
    }

    let cd_offset = u32::try_from(out.len())
        .map_err(|_| "ZIP32 central directory offset overflow (>4 GiB)".to_string())?;
    let cd_size = u32::try_from(central_dir.len())
        .map_err(|_| "ZIP32 central directory size overflow (>4 GiB)".to_string())?;
    let entry_count = u16::try_from(entries.len())
        .map_err(|_| "ZIP32 entry count overflow".to_string())?;
    out.extend_from_slice(&central_dir);

    // End of central directory record
    out.extend_from_slice(&0x0605_4B50u32.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes()); // disk number
    out.extend_from_slice(&0u16.to_le_bytes()); // cd start disk
    out.extend_from_slice(&entry_count.to_le_bytes());
    out.extend_from_slice(&entry_count.to_le_bytes());
    out.extend_from_slice(&cd_size.to_le_bytes());
    out.extend_from_slice(&cd_offset.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes()); // comment len

    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generate_xlsx_produces_valid_ooxml_zip() {
        let apps = vec![AppUsage {
            package_name: "com.example.app".to_string(),
            app_name: "Example App".to_string(),
            rx_bytes: 2048,
            tx_bytes: 1024,
            total_bytes: 3072,
            connection_count: 2,
            foreground_time_ms: Some(0),
            icon_base64: None,
        }];
        let zip = Exporter::generate_xlsx(&apps, "Today", 2048, 1024);
        assert!(zip.starts_with(&[0x50, 0x4B, 0x03, 0x04]), "must start with ZIP local header");
        let text = String::from_utf8_lossy(&zip);
        for required in [
            "[Content_Types].xml",
            "_rels/.rels",
            "xl/workbook.xml",
            "xl/_rels/workbook.xml.rels",
            "xl/styles.xml",
            "xl/worksheets/sheet1.xml",
        ] {
            assert!(text.contains(required), "missing OOXML part: {}", required);
        }
        assert!(text.contains("Example App"));
        assert!(text.contains("<v>3072</v>"));
    }

    #[test]
    fn crc32_matches_standard_vector() {
        assert_eq!(crc32(b"123456789"), 0xCBF4_3926);
    }

    #[test]
    fn xlsx_strips_control_chars_and_adds_unattributed_row() {
        let apps = vec![AppUsage {
            package_name: "com.test.bad\u{0007}pkg".to_string(),
            app_name: "Bad\u{0000}App".to_string(),
            rx_bytes: 1000,
            tx_bytes: 500,
            total_bytes: 1500,
            connection_count: 1,
            foreground_time_ms: Some(0),
            icon_base64: None,
        }];
        let zip = Exporter::generate_xlsx(&apps, "Today", 2000, 1000);
        let text = String::from_utf8_lossy(&zip);
        let sheet_start = text.find("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<worksheet").unwrap();
        let sheet_end = text[sheet_start..].find("</worksheet>").unwrap() + sheet_start + "</worksheet>".len();
        let sheet_xml = &text[sheet_start..sheet_end];
        assert!(!sheet_xml.contains('\u{0000}') && !sheet_xml.contains('\u{0007}'));
        assert!(sheet_xml.contains("BadApp"));
        assert!(sheet_xml.contains("com.test.badpkg"));
        assert!(sheet_xml.contains("Unattributed / Other Traffic"));
        assert!(sheet_xml.contains("<v>1500</v>"));

        // Verify EOCD record structure and entry count (6 OOXML parts)
        let eocd_start = zip.len() - 22;
        assert_eq!(&zip[eocd_start..eocd_start + 4], &[0x50, 0x4B, 0x05, 0x06]);
        let total_entries = u16::from_le_bytes([zip[eocd_start + 10], zip[eocd_start + 11]]);
        assert_eq!(total_entries, 6);
    }
}
