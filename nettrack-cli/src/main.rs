use std::env;
use std::thread;
use std::time::Duration;

use nettrack_core::exporter::Exporter;
use nettrack_core::models::{DateRangeFilter, ExportFormat};
use nettrack_core::TelemetryEngine;

fn main() {
    println!("🌐 NetTrack CLI — High-Performance Network Telemetry Suite");
    println!("============================================================");

    let engine = TelemetryEngine::new().expect("Failed to initialize Telemetry Engine");
    let args: Vec<String> = env::args().collect();

    if args.len() > 1 && args[1] == "export" {
        let format = if args.len() > 2 && args[2] == "xlsx" {
            ExportFormat::Xlsx
        } else {
            ExportFormat::Csv
        };

        println!("Generating {:?} export report...", format);
        match engine.export_report(format, DateRangeFilter::Today, None) {
            Ok(rec) => {
                println!("✅ Export succeeded: {}", rec.file_path);
                println!("   Size: {} bytes, Records: {}", rec.size_bytes, rec.record_count);
            }
            Err(e) => eprintln!("❌ Export failed: {}", e),
        }
        return;
    }

    if args.len() > 1 && args[1] == "interfaces" {
        let payload = engine.get_dashboard();
        println!("\n📡 Detected Network Interfaces ({}):", payload.interfaces.len());
        println!("{:<24} {:<12} {:<18} {:<12} {:<12}", "Name", "Type", "MAC", "RX", "TX");
        println!("{}", "-".repeat(80));
        for iface in payload.interfaces {
            println!(
                "{:<24} {:<12?} {:<18} {:<12} {:<12}",
                iface.display_name.chars().take(23).collect::<String>(),
                iface.interface_type,
                iface.mac_address,
                Exporter::format_bytes(iface.rx_bytes),
                Exporter::format_bytes(iface.tx_bytes)
            );
        }
        return;
    }

    // Default: Run live telemetry monitor for 5 cycles
    println!("Starting live monitoring (5 cycles)...\n");
    let worker = engine.start_background_worker();

    for i in 1..=5 {
        thread::sleep(Duration::from_millis(1500));
        let payload = engine.get_dashboard();
        let speed = payload.speed;

        println!(
            "[{}] Download: {:>9}/s | Upload: {:>9}/s | Active: {}",
            i,
            Exporter::format_bytes(speed.current_rx_bps as u64),
            Exporter::format_bytes(speed.current_tx_bps as u64),
            payload.active_interface.as_deref().unwrap_or("None")
        );

        if !payload.top_apps.is_empty() {
            print!("    Top Sockets: ");
            for app in payload.top_apps.iter().take(3) {
                print!("{} ({} conns)  ", app.app_name, app.connection_count);
            }
            println!();
        }
    }

    engine.stop_background_worker();
    let _ = worker.join();

    println!("\n✅ Telemetry engine operational and validated.");
}
