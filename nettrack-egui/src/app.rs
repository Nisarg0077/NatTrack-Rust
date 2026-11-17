use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use eframe::egui::{self, Align, Align2, Color32, Layout, Rect, RichText, Rounding, ScrollArea, Stroke, Ui, Vec2};
use nettrack_core::exporter::Exporter;
use nettrack_core::models::{AppUsage, DashboardPayload, DateRangeFilter, ExportFormat, ExportRecord};
use nettrack_core::startup::DesktopStartup;
use nettrack_core::TelemetryEngine;

use crate::ripple::LiquidRippleEngine;
use crate::theme::GlassTheme;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tab {
    Overview,
    Applications,
    Analytics,
    Export,
    Settings,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SortMode {
    TotalUsage,
    MostDownloaded,
    MostUploaded,
    AppName,
}

pub struct NetTrackApp {
    engine: Arc<TelemetryEngine>,
    theme: GlassTheme,
    current_tab: Tab,
    current_filter: DateRangeFilter,
    sort_mode: SortMode,
    search_query: String,
    ripple_engine: LiquidRippleEngine,

    // Cached state
    cached_dashboard: DashboardPayload,
    cached_apps: Vec<AppUsage>,
    cached_export_history: Vec<ExportRecord>,
    cached_trends: HashMap<String, Vec<u64>>,
    selected_app_detail: Option<AppUsage>,

    last_poll: Instant,
    toast_msg: Option<(String, Instant)>,
    autostart_enabled: bool,
}

impl NetTrackApp {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        let engine = TelemetryEngine::new().expect("Failed to initialize Telemetry Engine");
        let _worker = engine.start_background_worker();

        let theme = GlassTheme::dark();
        theme.apply_to_ctx(&cc.egui_ctx);

        let initial_dash = engine.get_dashboard();
        let initial_apps = engine.get_app_usages(&DateRangeFilter::Today);
        let initial_history = engine.get_export_history();
        let autostart = DesktopStartup::is_enabled();

        Self {
            engine,
            theme,
            current_tab: Tab::Overview,
            current_filter: DateRangeFilter::Today,
            sort_mode: SortMode::TotalUsage,
            search_query: String::new(),
            ripple_engine: LiquidRippleEngine::new(),

            cached_dashboard: initial_dash,
            cached_apps: initial_apps,
            cached_export_history: initial_history,
            cached_trends: HashMap::new(),
            selected_app_detail: None,

            last_poll: Instant::now(),
            toast_msg: None,
            autostart_enabled: autostart,
        }
    }

    fn set_toast(&mut self, text: impl Into<String>) {
        self.toast_msg = Some((text.into(), Instant::now()));
    }

    fn refresh_telemetry(&mut self) {
        if let Ok(dash) = self.engine.sample_once() {
            self.cached_dashboard = dash;
        }
        self.cached_apps = self.engine.get_app_usages(&self.current_filter);
        self.cached_export_history = self.engine.get_export_history();
    }
}

impl eframe::App for NetTrackApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        // Redraw at 60fps for smooth ripple & speed animation, poll engine every 1s
        ctx.request_repaint_after(Duration::from_millis(50));

        if self.last_poll.elapsed() >= Duration::from_millis(1000) {
            self.cached_dashboard = self.engine.get_dashboard();
            self.last_poll = Instant::now();
        }

        // Pointer click creates liquid wave ripple
        if ctx.input(|i| i.pointer.any_pressed()) {
            if let Some(pos) = ctx.input(|i| i.pointer.interact_pos()) {
                self.ripple_engine.add_interaction(pos);
            }
        }

        let full_screen_rect = ctx.screen_rect();

        // 1. Paint Ambient Radiant Aurora Background & Water Ripples
        egui::CentralPanel::default()
            .frame(egui::Frame::none().fill(self.theme.bg))
            .show(ctx, |ui| {
                self.ripple_engine
                    .paint_background(ui, full_screen_rect, self.theme.is_dark);

                // 2. Main Layout Container
                ui.horizontal(|ui| {
                    // Desktop Glass Sidebar
                    self.render_sidebar(ui);

                    // Content Area
                    ui.vertical(|ui| {
                        self.render_top_toolbar(ui);
                        ui.add_space(8.0);

                        ScrollArea::vertical()
                            .auto_shrink([false, false])
                            .show(ui, |ui| {
                                match self.current_tab {
                                    Tab::Overview => self.render_overview_tab(ui),
                                    Tab::Applications => self.render_apps_tab(ui),
                                    Tab::Analytics => self.render_analytics_tab(ui),
                                    Tab::Export => self.render_export_tab(ui),
                                    Tab::Settings => self.render_settings_tab(ui),
                                }
                            });
                    });
                });

                // Toast Notification Overlay
                if let Some((msg, time)) = &self.toast_msg {
                    if time.elapsed() < Duration::from_secs(3) {
                        render_toast_island(ui, &self.theme, msg);
                    }
                }

                // Modal Dialog for App Details
                if let Some(app) = self.selected_app_detail.clone() {
                    self.render_app_modal(ctx, &app);
                }
            });
    }
}

impl NetTrackApp {
    fn render_sidebar(&mut self, ui: &mut Ui) {
        let sidebar_frame = egui::Frame {
            inner_margin: egui::Margin::symmetric(14.0, 20.0),
            outer_margin: egui::Margin::same(0.0),
            rounding: Rounding::ZERO,
            fill: self.theme.glass_surface,
            stroke: Stroke::new(1.0_f32, self.theme.glass_border),
            shadow: egui::epaint::Shadow::NONE,
        };

        sidebar_frame.show(ui, |ui| {
            ui.set_width(220.0);
            ui.set_height(ui.available_height());

            // Brand Header
            ui.horizontal(|ui| {
                let (rect, _resp) = ui.allocate_exact_size(Vec2::new(34.0, 34.0), egui::Sense::hover());
                ui.painter().rect_filled(rect, 8.0, self.theme.primary);
                ui.painter().text(
                    rect.center(),
                    Align2::CENTER_CENTER,
                    "🌐",
                    egui::FontId::proportional(18.0),
                    Color32::WHITE,
                );

                ui.vertical(|ui| {
                    ui.label(RichText::new("NetTrack").strong().size(18.0).color(self.theme.text_primary));
                    ui.label(RichText::new("Native Rust 2.0").size(10.5).color(self.theme.text_secondary));
                });
            });

            ui.add_space(18.0);

            // Active Adapter Pill
            let iface_name = self.cached_dashboard.active_interface.as_deref().unwrap_or("Wi-Fi Active");
            self.theme.capsule_frame().show(ui, |ui| {
                ui.horizontal(|ui| {
                    let (dot_rect, _) = ui.allocate_exact_size(Vec2::new(8.0, 8.0), egui::Sense::hover());
                    ui.painter().circle_filled(dot_rect.center(), 4.0, self.theme.success);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("Live Telemetry").strong().size(11.0).color(self.theme.text_primary));
                        ui.label(RichText::new(iface_name).size(10.0).color(self.theme.text_secondary));
                    });
                });
            });

            ui.add_space(20.0);

            // Navigation Items
            let nav_btn = |ui: &mut Ui, label: &str, icon: &str, active: bool| -> bool {
                let btn = egui::Button::new(RichText::new(format!("{}  {}", icon, label)).size(13.5).color(
                    if active { self.theme.text_primary } else { self.theme.text_secondary }
                ))
                .rounding(Rounding::same(12.0))
                .fill(if active { Color32::from_rgba_premultiplied(255, 255, 255, 30) } else { Color32::TRANSPARENT })
                .stroke(if active { Stroke::new(1.0_f32, self.theme.glass_border) } else { Stroke::NONE });

                ui.add_sized([ui.available_width(), 36.0], btn).clicked()
            };

            if nav_btn(ui, "Overview", "📊", self.current_tab == Tab::Overview) {
                self.current_tab = Tab::Overview;
            }
            ui.add_space(4.0);
            if nav_btn(ui, "Applications", "📦", self.current_tab == Tab::Applications) {
                self.current_tab = Tab::Applications;
                self.cached_apps = self.engine.get_app_usages(&self.current_filter);
            }
            ui.add_space(4.0);
            if nav_btn(ui, "Analytics", "📈", self.current_tab == Tab::Analytics) {
                self.current_tab = Tab::Analytics;
            }
            ui.add_space(4.0);
            if nav_btn(ui, "Export Center", "📑", self.current_tab == Tab::Export) {
                self.current_tab = Tab::Export;
                self.cached_export_history = self.engine.get_export_history();
            }
            ui.add_space(4.0);
            if nav_btn(ui, "Settings", "⚙️", self.current_tab == Tab::Settings) {
                self.current_tab = Tab::Settings;
            }

            ui.with_layout(Layout::bottom_up(Align::Center), |ui| {
                ui.add_space(10.0);
                let refresh_btn = egui::Button::new(RichText::new("↻ Refresh Telemetry").size(12.5).color(Color32::WHITE))
                    .rounding(Rounding::same(999.0))
                    .fill(self.theme.primary);
                if ui.add_sized([ui.available_width(), 34.0], refresh_btn).clicked() {
                    self.refresh_telemetry();
                    self.set_toast("Telemetry refreshed");
                }
            });
        });
    }

    fn render_top_toolbar(&mut self, ui: &mut Ui) {
        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let title = match self.current_tab {
                Tab::Overview => "Overview",
                Tab::Applications => "Applications",
                Tab::Analytics => "Analytics & Adapters",
                Tab::Export => "Export Center",
                Tab::Settings => "Settings",
            };
            ui.label(RichText::new(title).strong().size(24.0).color(self.theme.text_primary));

            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                ui.add_space(16.0);
                // Time Range Filter Capsule
                self.theme.capsule_frame().show(ui, |ui| {
                    ui.horizontal(|ui| {
                        let filter_btn = |ui: &mut Ui, label: &str, active: bool| -> bool {
                            let text = RichText::new(label).size(12.0).color(
                                if active { Color32::WHITE } else { self.theme.text_secondary }
                            );
                            let btn = egui::Button::new(text)
                                .rounding(Rounding::same(999.0))
                                .fill(if active { self.theme.primary } else { Color32::TRANSPARENT });
                            ui.add(btn).clicked()
                        };

                        if filter_btn(ui, "Today", self.current_filter == DateRangeFilter::Today) {
                            self.current_filter = DateRangeFilter::Today;
                            self.cached_apps = self.engine.get_app_usages(&self.current_filter);
                        }
                        if filter_btn(ui, "Yesterday", self.current_filter == DateRangeFilter::Yesterday) {
                            self.current_filter = DateRangeFilter::Yesterday;
                            self.cached_apps = self.engine.get_app_usages(&self.current_filter);
                        }
                        if filter_btn(ui, "7D", self.current_filter == DateRangeFilter::Last7Days) {
                            self.current_filter = DateRangeFilter::Last7Days;
                            self.cached_apps = self.engine.get_app_usages(&self.current_filter);
                        }
                        if filter_btn(ui, "30D", self.current_filter == DateRangeFilter::Last30Days) {
                            self.current_filter = DateRangeFilter::Last30Days;
                            self.cached_apps = self.engine.get_app_usages(&self.current_filter);
                        }
                    });
                });
            });
        });
    }

    fn render_overview_tab(&mut self, ui: &mut Ui) {
        ui.add_space(10.0);

        // 1. Live Speed Gauge Cards
        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let half_width = (ui.available_width() - 32.0) * 0.5;

            // RX Download Speed Card
            let speed = &self.cached_dashboard.speed;
            self.theme.glass_card_frame().show(ui, |ui| {
                ui.set_width(half_width);
                ui.vertical(|ui| {
                    ui.horizontal(|ui| {
                        ui.label(RichText::new("↓").size(18.0).color(self.theme.cyan));
                        ui.label(RichText::new("Download Speed").size(13.0).color(self.theme.text_secondary));
                    });
                    ui.add_space(6.0);
                    let rx_fmt = Exporter::format_bytes(speed.current_rx_bps as u64);
                    ui.label(RichText::new(format!("{}/s", rx_fmt)).strong().size(32.0).color(self.theme.text_primary));
                    ui.add_space(4.0);
                    let peak_fmt = Exporter::format_bytes(speed.peak_rx_bps as u64);
                    ui.label(RichText::new(format!("Peak: {}/s", peak_fmt)).size(11.5).color(self.theme.text_secondary));
                });
            });

            // TX Upload Speed Card
            self.theme.glass_card_frame().show(ui, |ui| {
                ui.set_width(half_width);
                ui.vertical(|ui| {
                    ui.horizontal(|ui| {
                        ui.label(RichText::new("↑").size(18.0).color(self.theme.success));
                        ui.label(RichText::new("Upload Speed").size(13.0).color(self.theme.text_secondary));
                    });
                    ui.add_space(6.0);
                    let tx_fmt = Exporter::format_bytes(speed.current_tx_bps as u64);
                    ui.label(RichText::new(format!("{}/s", tx_fmt)).strong().size(32.0).color(self.theme.text_primary));
                    ui.add_space(4.0);
                    let peak_fmt = Exporter::format_bytes(speed.peak_tx_bps as u64);
                    ui.label(RichText::new(format!("Peak: {}/s", peak_fmt)).size(11.5).color(self.theme.text_secondary));
                });
            });
        });

        ui.add_space(16.0);

        // 2. Today's Summary Inset Card
        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let full_w = ui.available_width() - 16.0;

            self.theme.glass_card_frame().show(ui, |ui| {
                ui.set_width(full_w);
                ui.vertical(|ui| {
                    let daily = &self.cached_dashboard.daily_summary;
                    ui.horizontal(|ui| {
                        ui.vertical(|ui| {
                            ui.label(RichText::new("Today's Total Consumption").strong().size(16.0).color(self.theme.text_primary));
                            ui.label(RichText::new("Local hardware telemetry accumulator").size(11.5).color(self.theme.text_secondary));
                        });
                        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                            let total_str = Exporter::format_bytes(daily.total_combined_bytes);
                            self.theme.capsule_frame().show(ui, |ui| {
                                ui.label(RichText::new(total_str).strong().size(15.0).color(self.theme.cyan));
                            });
                        });
                    });

                    ui.add_space(14.0);
                    ui.separator();
                    ui.add_space(12.0);

                    // 4 stat boxes
                    ui.columns(4, |cols| {
                        cols[0].vertical(|ui| {
                            ui.label(RichText::new("Downloaded (RX)").size(11.0).color(self.theme.text_secondary));
                            ui.label(RichText::new(Exporter::format_bytes(daily.total_rx_bytes)).strong().size(16.0));
                        });
                        cols[1].vertical(|ui| {
                            ui.label(RichText::new("Uploaded (TX)").size(11.0).color(self.theme.text_secondary));
                            ui.label(RichText::new(Exporter::format_bytes(daily.total_tx_bytes)).strong().size(16.0));
                        });
                        cols[2].vertical(|ui| {
                            ui.label(RichText::new("Peak Traffic Hour").size(11.0).color(self.theme.text_secondary));
                            let peak_txt = format!("{}:00", daily.peak_hour);
                            ui.label(RichText::new(peak_txt).strong().size(16.0));
                        });
                        cols[3].vertical(|ui| {
                            ui.label(RichText::new("Active Hardware").size(11.0).color(self.theme.text_secondary));
                            let iface = self.cached_dashboard.active_interface.as_deref().unwrap_or("Wi-Fi");
                            ui.label(RichText::new(iface).strong().size(16.0));
                        });
                    });
                });
            });
        });

        ui.add_space(16.0);

        // 3. Top Network Applications List
        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let full_w = ui.available_width() - 16.0;

            self.theme.glass_card_frame().show(ui, |ui| {
                ui.set_width(full_w);
                ui.vertical(|ui| {
                    ui.horizontal(|ui| {
                        ui.label(RichText::new("Top Consuming Applications").strong().size(16.0).color(self.theme.text_primary));
                        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                            if ui.button(RichText::new("View All →").size(12.5).color(self.theme.primary)).clicked() {
                                self.current_tab = Tab::Applications;
                            }
                        });
                    });

                    ui.add_space(10.0);
                    let top_apps = self.cached_dashboard.top_apps.clone();
                    let total_combined = self.cached_dashboard.daily_summary.total_combined_bytes;

                    if top_apps.is_empty() {
                        ui.label(RichText::new("No applications detected in this sample.").size(12.5).color(self.theme.text_secondary));
                    } else {
                        for app in top_apps.iter().take(6) {
                            self.render_app_row(ui, app, total_combined);
                        }
                    }
                });
            });
        });
    }

    fn render_apps_tab(&mut self, ui: &mut Ui) {
        ui.add_space(10.0);

        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let full_w = ui.available_width() - 16.0;

            ui.vertical(|ui| {
                // Search bar and Sort controls
                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.horizontal(|ui| {
                        ui.label(RichText::new("🔍").size(14.0));
                        ui.add_sized(
                            [260.0, 28.0],
                            egui::TextEdit::singleline(&mut self.search_query).hint_text("Search processes and apps..."),
                        );

                        ui.add_space(20.0);
                        ui.label(RichText::new("Sort by:").size(12.0).color(self.theme.text_secondary));
                        egui::ComboBox::from_id_salt("sort_mode_combo")
                            .selected_text(match self.sort_mode {
                                SortMode::TotalUsage => "Highest Usage",
                                SortMode::MostDownloaded => "Most Downloaded",
                                SortMode::MostUploaded => "Most Uploaded",
                                SortMode::AppName => "App Name",
                            })
                            .show_ui(ui, |ui| {
                                ui.selectable_value(&mut self.sort_mode, SortMode::TotalUsage, "Highest Usage");
                                ui.selectable_value(&mut self.sort_mode, SortMode::MostDownloaded, "Most Downloaded");
                                ui.selectable_value(&mut self.sort_mode, SortMode::MostUploaded, "Most Uploaded");
                                ui.selectable_value(&mut self.sort_mode, SortMode::AppName, "App Name");
                            });
                    });
                });

                ui.add_space(14.0);

                // Full Applications Table
                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        let mut apps = self.cached_apps.clone();

                        // Filter by search query
                        let q = self.search_query.trim().to_lowercase();
                        if !q.is_empty() {
                            apps.retain(|a| {
                                a.app_name.to_lowercase().contains(&q)
                                    || a.package_name.to_lowercase().contains(&q)
                            });
                        }

                        // Sort
                        match self.sort_mode {
                            SortMode::TotalUsage => apps.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes)),
                            SortMode::MostDownloaded => apps.sort_by(|a, b| b.rx_bytes.cmp(&a.rx_bytes)),
                            SortMode::MostUploaded => apps.sort_by(|a, b| b.tx_bytes.cmp(&a.tx_bytes)),
                            SortMode::AppName => apps.sort_by(|a, b| a.app_name.cmp(&b.app_name)),
                        }

                        let total_sum: u64 = apps.iter().map(|a| a.total_bytes).sum();

                        if apps.is_empty() {
                            ui.label(RichText::new("No matching applications found.").size(13.0).color(self.theme.text_secondary));
                        } else {
                            for app in &apps {
                                self.render_app_row(ui, app, total_sum);
                            }
                        }
                    });
                });
            });
        });
    }

    fn render_app_row(&mut self, ui: &mut Ui, app: &AppUsage, total_combined: u64) {
        let row_frame = egui::Frame {
            inner_margin: egui::Margin::symmetric(12.0, 10.0),
            outer_margin: egui::Margin::symmetric(0.0, 3.0),
            rounding: Rounding::same(12.0),
            fill: Color32::from_rgba_premultiplied(255, 255, 255, 8),
            stroke: Stroke::new(1.0_f32, Color32::from_rgba_premultiplied(255, 255, 255, 15)),
            shadow: egui::epaint::Shadow::NONE,
        };

        let response = row_frame.show(ui, |ui| {
            ui.horizontal(|ui| {
                // Icon Avatar
                let first_char = app.app_name.chars().next().unwrap_or('⚡').to_uppercase().to_string();
                let (avatar_rect, _) = ui.allocate_exact_size(Vec2::new(32.0, 32.0), egui::Sense::hover());
                ui.painter().rect_filled(avatar_rect, 8.0, Color32::from_rgba_premultiplied(255, 255, 255, 18));
                ui.painter().text(
                    avatar_rect.center(),
                    Align2::CENTER_CENTER,
                    &first_char,
                    egui::FontId::proportional(15.0),
                    self.theme.text_primary,
                );

                ui.add_space(8.0);

                // Name & Package
                ui.vertical(|ui| {
                    ui.label(RichText::new(&app.app_name).strong().size(13.5).color(self.theme.text_primary));
                    ui.label(RichText::new(&app.package_name).size(11.0).color(self.theme.text_secondary));
                });

                // Metrics on right
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    let share = if total_combined > 0 {
                        (app.total_bytes as f64 / total_combined as f64) * 100.0
                    } else {
                        0.0
                    };
                    ui.label(RichText::new(format!("{:.1}%", share)).strong().size(13.0).color(self.theme.cyan));
                    ui.add_space(16.0);

                    ui.vertical(|ui| {
                        ui.label(RichText::new(Exporter::format_bytes(app.total_bytes)).strong().size(13.5));
                        let sub = format!("↓ {}  ↑ {}", Exporter::format_bytes(app.rx_bytes), Exporter::format_bytes(app.tx_bytes));
                        ui.label(RichText::new(sub).size(10.5).color(self.theme.text_secondary));
                    });
                });
            });
        });

        // Click opens App Detail Modal
        if response.response.interact(egui::Sense::click()).clicked() {
            let trend = self.engine.get_app_7day_trend(&app.package_name);
            self.cached_trends.insert(app.package_name.clone(), trend);
            self.selected_app_detail = Some(app.clone());
        }
    }

    fn render_analytics_tab(&mut self, ui: &mut Ui) {
        ui.add_space(10.0);

        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let full_w = ui.available_width() - 16.0;

            ui.vertical(|ui| {
                // 24h Hourly Histogram
                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("24-Hour Telemetry Profile").strong().size(16.0).color(self.theme.text_primary));
                        ui.label(RichText::new("Hourly distribution of network bandwidth").size(11.5).color(self.theme.text_secondary));
                        ui.add_space(14.0);

                        let hourly = &self.cached_dashboard.daily_summary.hourly_distribution;
                        let max_val = *hourly.iter().max().unwrap_or(&1).max(&1);
                        let peak_h = self.cached_dashboard.daily_summary.peak_hour as usize;

                        let (chart_rect, _) = ui.allocate_exact_size(Vec2::new(full_w - 36.0, 140.0), egui::Sense::hover());
                        let painter = ui.painter();

                        let num_bars = 24;
                        let bar_spacing = 4.0;
                        let bar_width = (chart_rect.width() - (num_bars as f32 - 1.0) * bar_spacing) / num_bars as f32;

                        for (i, &bytes) in hourly.iter().enumerate() {
                            let bar_x = chart_rect.min.x + i as f32 * (bar_width + bar_spacing);
                            let height_pct = (bytes as f32 / max_val as f32).clamp(0.04, 1.0);
                            let bar_h = chart_rect.height() * height_pct;
                            let bar_y = chart_rect.max.y - bar_h;

                            let bar_rect = Rect::from_min_size(egui::pos2(bar_x, bar_y), Vec2::new(bar_width, bar_h));
                            let color = if i == peak_h {
                                Color32::from_rgb(0, 122, 255)
                            } else {
                                Color32::from_rgba_premultiplied(0, 122, 255, 90)
                            };

                            painter.rect_filled(bar_rect, 4.0, color);
                        }
                    });
                });

                ui.add_space(16.0);

                // Hardware Network Adapters Card
                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("Detected Network Hardware Adapters").strong().size(16.0).color(self.theme.text_primary));
                        ui.add_space(10.0);

                        for iface in self.cached_dashboard.interfaces.iter().filter(|i| i.is_up || i.total_bytes > 0) {
                            ui.group(|ui| {
                                ui.horizontal(|ui| {
                                    ui.vertical(|ui| {
                                        ui.label(RichText::new(&iface.display_name).strong().size(13.5));
                                        ui.label(RichText::new(format!("MAC: {}", iface.mac_address)).size(11.0).color(self.theme.text_secondary));
                                    });
                                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                                        let stats = format!("Total: {}  (↓ {}  ↑ {})", Exporter::format_bytes(iface.total_bytes), Exporter::format_bytes(iface.rx_bytes), Exporter::format_bytes(iface.tx_bytes));
                                        ui.label(RichText::new(stats).size(12.0).color(self.theme.cyan));
                                    });
                                });
                            });
                            ui.add_space(4.0);
                        }
                    });
                });
            });
        });
    }

    fn render_export_tab(&mut self, ui: &mut Ui) {
        ui.add_space(10.0);

        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let full_w = ui.available_width() - 16.0;

            ui.vertical(|ui| {
                // Action Buttons
                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("Export Telemetry Reports").strong().size(16.0));
                        ui.label(RichText::new("Generate professional Excel spreadsheets or universal CSV files").size(12.0).color(self.theme.text_secondary));
                        ui.add_space(14.0);

                        ui.horizontal(|ui| {
                            let xlsx_btn = egui::Button::new(RichText::new("📑 Export to Excel (.xlsx)").size(13.0).color(Color32::WHITE))
                                .rounding(Rounding::same(999.0))
                                .fill(self.theme.primary);
                            if ui.add(xlsx_btn).clicked() {
                                match self.engine.export_report(ExportFormat::Xlsx, self.current_filter.clone(), None) {
                                    Ok(rec) => {
                                        self.set_toast(format!("Saved to {}", rec.file_name));
                                        self.cached_export_history = self.engine.get_export_history();
                                    }
                                    Err(e) => self.set_toast(format!("Export failed: {}", e)),
                                }
                            }

                            ui.add_space(10.0);

                            let csv_btn = egui::Button::new(RichText::new("📄 Export to CSV").size(13.0))
                                .rounding(Rounding::same(999.0));
                            if ui.add(csv_btn).clicked() {
                                match self.engine.export_report(ExportFormat::Csv, self.current_filter.clone(), None) {
                                    Ok(rec) => {
                                        self.set_toast(format!("Saved to {}", rec.file_name));
                                        self.cached_export_history = self.engine.get_export_history();
                                    }
                                    Err(e) => self.set_toast(format!("Export failed: {}", e)),
                                }
                            }
                        });
                    });
                });

                ui.add_space(16.0);

                // History List
                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("Export Archives History").strong().size(16.0));
                        ui.add_space(10.0);

                        let history = self.cached_export_history.clone();
                        if history.is_empty() {
                            ui.label(RichText::new("No exports recorded yet.").size(12.5).color(self.theme.text_secondary));
                        } else {
                            for rec in &history {
                                ui.group(|ui| {
                                    ui.horizontal(|ui| {
                                        ui.vertical(|ui| {
                                            ui.label(RichText::new(&rec.file_name).strong().size(13.0));
                                            ui.label(RichText::new(format!("{} • {} • {} records", rec.created_at, Exporter::format_bytes(rec.size_bytes), rec.record_count)).size(11.0).color(self.theme.text_secondary));
                                        });

                                        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                                            if ui.button("🗑️ Delete").clicked() {
                                                let _ = self.engine.delete_export_record(&rec.id);
                                                self.cached_export_history = self.engine.get_export_history();
                                                self.set_toast("Record deleted");
                                            }
                                        });
                                    });
                                });
                                ui.add_space(4.0);
                            }
                        }
                    });
                });
            });
        });
    }

    fn render_settings_tab(&mut self, ui: &mut Ui) {
        ui.add_space(10.0);

        ui.horizontal(|ui| {
            ui.add_space(16.0);
            let full_w = ui.available_width() - 16.0;

            ui.vertical(|ui| {
                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("Appearance & Theme").strong().size(16.0).color(self.theme.primary));
                        ui.add_space(10.0);

                        ui.horizontal(|ui| {
                            ui.label("Liquid Glass Theme:");
                            if ui.selectable_label(self.theme.is_dark, "Dark Obsidian").clicked() {
                                self.theme = GlassTheme::dark();
                                self.theme.apply_to_ctx(ui.ctx());
                            }
                            if ui.selectable_label(!self.theme.is_dark, "Slate Porcelain").clicked() {
                                self.theme = GlassTheme::light();
                                self.theme.apply_to_ctx(ui.ctx());
                            }
                        });
                    });
                });

                ui.add_space(14.0);

                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("System Integrations").strong().size(16.0).color(self.theme.primary));
                        ui.add_space(10.0);

                        if ui.checkbox(&mut self.autostart_enabled, "Launch NetTrack on Windows Boot (Task Scheduler)").changed() {
                            if self.autostart_enabled {
                                if let Ok(exe) = std::env::current_exe() {
                                    let _ = DesktopStartup::enable(&exe.to_string_lossy());
                                    self.set_toast("Auto-start enabled");
                                }
                            } else {
                                let _ = DesktopStartup::disable();
                                self.set_toast("Auto-start disabled");
                            }
                        }
                    });
                });

                ui.add_space(14.0);

                self.theme.glass_card_frame().show(ui, |ui| {
                    ui.set_width(full_w);
                    ui.vertical(|ui| {
                        ui.label(RichText::new("About NetTrack Rust").strong().size(16.0).color(self.theme.primary));
                        ui.add_space(8.0);
                        ui.label(RichText::new("Architecture: 100% Native Rust & eframe GPU Renderer").size(13.0));
                        ui.label(RichText::new("Zero Web Technology • Direct Win32 IP Helper & Android TrafficStats Syscalls").size(12.0).color(self.theme.text_secondary));
                        ui.label(RichText::new("100% Private: All network telemetry processed locally on device.").size(12.0).color(self.theme.success));
                    });
                });
            });
        });
    }

    fn render_app_modal(&mut self, ctx: &egui::Context, app: &AppUsage) {
        egui::Window::new(format!("Application Telemetry: {}", app.app_name))
            .collapsible(false)
            .resizable(false)
            .fixed_size([460.0, 320.0])
            .anchor(Align2::CENTER_CENTER, egui::vec2(0.0, 0.0))
            .show(ctx, |ui| {
                ui.vertical(|ui| {
                    ui.label(RichText::new(&app.package_name).size(12.0).color(self.theme.text_secondary));
                    ui.add_space(12.0);

                    ui.columns(2, |cols| {
                        cols[0].group(|ui| {
                            ui.label("Downloaded (RX):");
                            ui.label(RichText::new(Exporter::format_bytes(app.rx_bytes)).strong().size(18.0));
                        });
                        cols[1].group(|ui| {
                            ui.label("Uploaded (TX):");
                            ui.label(RichText::new(Exporter::format_bytes(app.tx_bytes)).strong().size(18.0));
                        });
                    });

                    ui.add_space(12.0);
                    ui.label(RichText::new("7-Day Usage Trend:").strong().size(13.0));

                    if let Some(trend) = self.cached_trends.get(&app.package_name) {
                        let max_t = *trend.iter().max().unwrap_or(&1).max(&1);
                        let (rect, _) = ui.allocate_exact_size(Vec2::new(420.0, 70.0), egui::Sense::hover());
                        let painter = ui.painter();
                        let bar_w = rect.width() / 7.0 - 4.0;

                        for (i, &val) in trend.iter().enumerate() {
                            let h = (val as f32 / max_t as f32).clamp(0.08, 1.0) * rect.height();
                            let bar_x = rect.min.x + i as f32 * (bar_w + 4.0);
                            let bar_y = rect.max.y - h;
                            let b_rect = Rect::from_min_size(egui::pos2(bar_x, bar_y), Vec2::new(bar_w, h));
                            painter.rect_filled(b_rect, 4.0, self.theme.primary);
                        }
                    }

                    ui.add_space(16.0);
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        if ui.button("Close").clicked() {
                            self.selected_app_detail = None;
                        }
                    });
                });
            });
    }
}

fn render_toast_island(ui: &mut Ui, theme: &GlassTheme, msg: &str) {
    let screen = ui.ctx().screen_rect();
    let toast_pos = egui::pos2(screen.max.x - 240.0, screen.min.y + 24.0);

    egui::Area::new(egui::Id::new("toast_island"))
        .fixed_pos(toast_pos)
        .order(egui::Order::Tooltip)
        .show(ui.ctx(), |ui| {
            theme.capsule_frame().show(ui, |ui| {
                ui.label(RichText::new(format!("✓  {}", msg)).size(13.0).color(theme.text_primary));
            });
        });
}
