pub mod app;
pub mod ripple;
pub mod theme;

pub use app::NetTrackApp;

#[cfg(not(target_os = "android"))]
pub fn run_desktop() -> eframe::Result<()> {
    let native_options = eframe::NativeOptions {
        viewport: eframe::egui::ViewportBuilder::default()
            .with_inner_size([1140.0, 780.0])
            .with_min_inner_size([780.0, 540.0])
            .with_title("NetTrack — High-Performance Network Telemetry"),
        ..Default::default()
    };

    eframe::run_native(
        "NetTrack",
        native_options,
        Box::new(|cc| Ok(Box::new(NetTrackApp::new(cc)))),
    )
}

#[cfg(target_os = "android")]
#[no_mangle]
pub fn android_main(app: eframe::android_activity::AndroidApp) {
    let mut options = eframe::NativeOptions::default();
    options.android_app = Some(app);

    let _ = eframe::run_native(
        "NetTrack",
        options,
        Box::new(|cc| Ok(Box::new(NetTrackApp::new(cc)))),
    );
}
