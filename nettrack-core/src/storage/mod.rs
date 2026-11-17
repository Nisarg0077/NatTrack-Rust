use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufReader, BufWriter};
use std::path::{Path, PathBuf};
use std::sync::RwLock;

use chrono::{Local, NaiveDate, Timelike};
use serde::{Deserialize, Serialize};

use crate::models::{
    AppUsage, DailyTelemetry, DateRangeFilter, ExportRecord, TelemetrySettings,
};

/// Internal record for a specific app's consumption on a given day
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AppDailyRecord {
    pub package_name: String,
    pub app_name: String,
    pub rx_bytes: u64,
    pub tx_bytes: u64,
    pub total_bytes: u64,
    pub last_seen_millis: i64,
}

/// Day-level storage snapshot
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DayBucket {
    pub date: String, // "YYYY-MM-DD"
    pub total_rx_bytes: u64,
    pub total_tx_bytes: u64,
    pub hourly_rx: [u64; 24],
    pub hourly_tx: [u64; 24],
    pub apps: HashMap<String, AppDailyRecord>,
}

/// Persistent State Store
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PersistentState {
    pub settings: TelemetrySettings,
    pub last_system_rx: u64,
    pub last_system_tx: u64,
    pub export_history: Vec<ExportRecord>,
}

impl Default for PersistentState {
    fn default() -> Self {
        Self {
            settings: TelemetrySettings::default(),
            last_system_rx: 0,
            last_system_tx: 0,
            export_history: Vec::new(),
        }
    }
}

pub struct TelemetryStorage {
    data_dir: PathBuf,
    state: RwLock<PersistentState>,
    today_cache: RwLock<DayBucket>,
}

impl TelemetryStorage {
    /// Initialize storage in a specific base directory
    pub fn new(mut data_dir: PathBuf) -> Result<Self, String> {
        // Ensure data_dir is writable; if not, try fallback paths (especially crucial on Android)
        if fs::create_dir_all(&data_dir).is_err() {
            let fallback = Self::default_storage_dir();
            if fs::create_dir_all(&fallback).is_ok() {
                data_dir = fallback;
            } else {
                let temp = std::env::temp_dir().join("nettrack_data");
                if fs::create_dir_all(&temp).is_ok() {
                    data_dir = temp;
                } else {
                    data_dir = std::env::temp_dir();
                    let _ = fs::create_dir_all(&data_dir);
                }
            }
        }

        let state_file = data_dir.join("state.json");
        let state = if state_file.exists() {
            match File::open(&state_file) {
                Ok(f) => serde_json::from_reader(BufReader::new(f)).unwrap_or_default(),
                Err(_) => PersistentState::default(),
            }
        } else {
            PersistentState::default()
        };

        let today_str = Local::now().format("%Y-%m-%d").to_string();
        let today_file = data_dir.join(format!("day_{}.json", today_str));
        let today_bucket = if today_file.exists() {
            match File::open(&today_file) {
                Ok(f) => serde_json::from_reader(BufReader::new(f)).unwrap_or_else(|_| DayBucket {
                    date: today_str,
                    ..Default::default()
                }),
                Err(_) => DayBucket {
                    date: today_str,
                    ..Default::default()
                },
            }
        } else {
            DayBucket {
                date: today_str,
                ..Default::default()
            }
        };

        Ok(Self {
            data_dir,
            state: RwLock::new(state),
            today_cache: RwLock::new(today_bucket),
        })
    }

    /// Default system directory for NetTrack data
    pub fn default_storage_dir() -> PathBuf {
        if let Ok(custom) = std::env::var("NETTRACK_DATA_DIR") {
            let p = PathBuf::from(custom);
            if fs::create_dir_all(&p).is_ok() {
                return p;
            }
        }

        #[cfg(target_os = "android")]
        {
            let candidates = [
                "/data/user/0/com.nettrack.app.debug/files",
                "/data/user/0/com.nettrack.app/files",
                "/data/data/com.nettrack.app.debug/files",
                "/data/data/com.nettrack.app/files",
                "/data/user/0/com.nettrack.app.debug/cache",
                "/data/user/0/com.nettrack.app/cache",
                "/data/data/com.nettrack.app.debug/cache",
                "/data/data/com.nettrack.app/cache",
            ];
            for c in candidates {
                let p = PathBuf::from(c);
                if fs::create_dir_all(&p).is_ok() {
                    return p;
                }
            }
        }

        if let Ok(appdata) = std::env::var("APPDATA") {
            let p = Path::new(&appdata).join("NetTrack");
            if fs::create_dir_all(&p).is_ok() {
                return p;
            }
        }
        if let Ok(home) = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")) {
            let p = Path::new(&home).join(".nettrack");
            if fs::create_dir_all(&p).is_ok() {
                return p;
            }
        }
        let temp = std::env::temp_dir().join("nettrack_data");
        if fs::create_dir_all(&temp).is_ok() {
            return temp;
        }

        let local = PathBuf::from("./.nettrack_data");
        if fs::create_dir_all(&local).is_ok() {
            return local;
        }

        std::env::temp_dir()
    }

    /// Atomically persist state.json
    pub fn save_state(&self) -> Result<(), String> {
        let state = self.state.read().map_err(|e| e.to_string())?.clone();
        let state_file = self.data_dir.join("state.json");
        let temp_file = self.data_dir.join("state.json.tmp");

        let f = File::create(&temp_file).map_err(|e| format!("Cannot create tmp state: {}", e))?;
        serde_json::to_writer_pretty(BufWriter::new(f), &state)
            .map_err(|e| format!("Serialization error: {}", e))?;

        fs::rename(temp_file, state_file).map_err(|e| format!("Rename error: {}", e))?;
        Ok(())
    }

    /// Atomically persist today's day bucket
    pub fn save_today_bucket(&self) -> Result<(), String> {
        let bucket = self.today_cache.read().map_err(|e| e.to_string())?.clone();
        let day_file = self.data_dir.join(format!("day_{}.json", bucket.date));
        let temp_file = self.data_dir.join(format!("day_{}.json.tmp", bucket.date));

        let f = File::create(&temp_file).map_err(|e| format!("Cannot create tmp day: {}", e))?;
        serde_json::to_writer(BufWriter::new(f), &bucket)
            .map_err(|e| format!("Serialization error: {}", e))?;

        fs::rename(temp_file, day_file).map_err(|e| format!("Rename error: {}", e))?;
        Ok(())
    }

    /// Feed newly observed system totals and active connections into accumulator
    pub fn record_sample(
        &self,
        current_rx: u64,
        current_tx: u64,
        active_apps: &[AppUsage],
    ) -> Result<(u64, u64), String> {
        let now = Local::now();
        let today_str = now.format("%Y-%m-%d").to_string();
        let hour = now.hour() as usize;

        // 1. Compute delta against previous reading
        let mut state = self.state.write().map_err(|e| e.to_string())?;
        let last_rx = if state.last_system_rx == 0 {
            current_rx
        } else {
            state.last_system_rx
        };
        let last_tx = if state.last_system_tx == 0 {
            current_tx
        } else {
            state.last_system_tx
        };

        let mut delta_rx = current_rx.saturating_sub(last_rx);
        let mut delta_tx = current_tx.saturating_sub(last_tx);

        // System reboot / interface counter reset detection
        if current_rx < last_rx {
            delta_rx = current_rx;
        }
        if current_tx < last_tx {
            delta_tx = current_tx;
        }

        state.last_system_rx = current_rx;
        state.last_system_tx = current_tx;
        drop(state);

        // 2. Accumulate into today's bucket
        let mut bucket = self.today_cache.write().map_err(|e| e.to_string())?;

        // Date rollover check
        if bucket.date != today_str {
            // Save past bucket
            let old_file = self.data_dir.join(format!("day_{}.json", bucket.date));
            if let Ok(f) = File::create(old_file) {
                let _ = serde_json::to_writer(BufWriter::new(f), &*bucket);
            }
            // Reset to new day
            *bucket = DayBucket {
                date: today_str,
                ..Default::default()
            };
        }

        bucket.total_rx_bytes = bucket.total_rx_bytes.saturating_add(delta_rx);
        bucket.total_tx_bytes = bucket.total_tx_bytes.saturating_add(delta_tx);
        if hour < 24 {
            bucket.hourly_rx[hour] = bucket.hourly_rx[hour].saturating_add(delta_rx);
            bucket.hourly_tx[hour] = bucket.hourly_tx[hour].saturating_add(delta_tx);
        }

        // 3. Distribute delta among currently active apps weighted by connection count
        let total_conns: u32 = active_apps.iter().map(|a| a.connection_count.max(1)).sum();
        let now_millis = now.timestamp_millis();

        for app in active_apps {
            let app_entry = bucket
                .apps
                .entry(app.package_name.clone())
                .or_insert_with(|| AppDailyRecord {
                    package_name: app.package_name.clone(),
                    app_name: app.app_name.clone(),
                    rx_bytes: 0,
                    tx_bytes: 0,
                    total_bytes: 0,
                    last_seen_millis: now_millis,
                });

            app_entry.last_seen_millis = now_millis;

            if (delta_rx > 0 || delta_tx > 0) && total_conns > 0 {
                let conns = app.connection_count.max(1) as u64;
                let app_rx = (delta_rx * conns) / (total_conns as u64);
                let app_tx = (delta_tx * conns) / (total_conns as u64);

                app_entry.rx_bytes = app_entry.rx_bytes.saturating_add(app_rx);
                app_entry.tx_bytes = app_entry.tx_bytes.saturating_add(app_tx);
                app_entry.total_bytes = app_entry.rx_bytes.saturating_add(app_entry.tx_bytes);
            }
        }

        drop(bucket);

        // Periodically persist to disk
        let _ = self.save_state();
        let _ = self.save_today_bucket();

        Ok((delta_rx, delta_tx))
    }

    /// Get dedicated exports directory
    pub fn get_export_dir(&self) -> PathBuf {
        let dir = self.data_dir.join("exports");
        let _ = fs::create_dir_all(&dir);
        dir
    }

    /// Retrieve today's daily telemetry summary
    pub fn get_today_telemetry(&self) -> DailyTelemetry {
        let bucket = self.today_cache.read().unwrap();
        let mut hourly_distribution = Vec::with_capacity(24);
        let mut peak_hour = 0u8;
        let mut peak_hour_bytes = 0u64;

        for h in 0..24 {
            let total_h = bucket.hourly_rx[h].saturating_add(bucket.hourly_tx[h]);
            hourly_distribution.push(total_h);
            if total_h > peak_hour_bytes {
                peak_hour_bytes = total_h;
                peak_hour = h as u8;
            }
        }

        DailyTelemetry {
            date: bucket.date.clone(),
            total_rx_bytes: bucket.total_rx_bytes,
            total_tx_bytes: bucket.total_tx_bytes,
            total_combined_bytes: bucket
                .total_rx_bytes
                .saturating_add(bucket.total_tx_bytes),
            peak_hour,
            peak_hour_bytes,
            hourly_distribution,
        }
    }

    /// Load DayBucket from disk for a specific date
    pub fn load_day_bucket(&self, date_str: &str) -> Option<DayBucket> {
        let today = self.today_cache.read().unwrap();
        if today.date == date_str {
            return Some(today.clone());
        }
        drop(today);

        let file = self.data_dir.join(format!("day_{}.json", date_str));
        if file.exists() {
            let f = File::open(file).ok()?;
            serde_json::from_reader(BufReader::new(f)).ok()
        } else {
            None
        }
    }

    /// Query aggregated application usages across a date filter
    pub fn get_app_usages(&self, filter: &DateRangeFilter) -> Vec<AppUsage> {
        let dates = self.resolve_dates_for_filter(filter);
        let mut map: HashMap<String, AppUsage> = HashMap::new();

        for date in dates {
            if let Some(bucket) = self.load_day_bucket(&date) {
                for (pkg, record) in bucket.apps {
                    let entry = map.entry(pkg.clone()).or_insert_with(|| AppUsage {
                        package_name: pkg,
                        app_name: record.app_name,
                        rx_bytes: 0,
                        tx_bytes: 0,
                        total_bytes: 0,
                        connection_count: 0,
                        icon_base64: None,
                        foreground_time_ms: None,
                    });
                    entry.rx_bytes = entry.rx_bytes.saturating_add(record.rx_bytes);
                    entry.tx_bytes = entry.tx_bytes.saturating_add(record.tx_bytes);
                    entry.total_bytes = entry.rx_bytes.saturating_add(entry.tx_bytes);
                }
            }
        }

        let mut list: Vec<AppUsage> = map.into_values().collect();
        list.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes));
        list
    }

    /// Get 7-day trend (in bytes) for a specific app
    pub fn get_app_7day_trend(&self, package_name: &str) -> Vec<u64> {
        let mut trend = Vec::with_capacity(7);
        let today = Local::now().date_naive();

        for i in (0..7).rev() {
            let date = today - chrono::Duration::days(i);
            let date_str = date.format("%Y-%m-%d").to_string();

            let bytes = if let Some(bucket) = self.load_day_bucket(&date_str) {
                bucket
                    .apps
                    .get(package_name)
                    .map(|r| r.total_bytes)
                    .unwrap_or(0)
            } else {
                0
            };
            trend.push(bytes);
        }

        trend
    }

    /// Resolve DateRangeFilter to list of date strings ("YYYY-MM-DD")
    fn resolve_dates_for_filter(&self, filter: &DateRangeFilter) -> Vec<String> {
        let today = Local::now().date_naive();
        match filter {
            DateRangeFilter::Today => vec![today.format("%Y-%m-%d").to_string()],
            DateRangeFilter::Yesterday => {
                let y = today - chrono::Duration::days(1);
                vec![y.format("%Y-%m-%d").to_string()]
            }
            DateRangeFilter::Last7Days => (0..7)
                .rev()
                .map(|i| (today - chrono::Duration::days(i)).format("%Y-%m-%d").to_string())
                .collect(),
            DateRangeFilter::Last30Days => (0..30)
                .rev()
                .map(|i| (today - chrono::Duration::days(i)).format("%Y-%m-%d").to_string())
                .collect(),
            DateRangeFilter::Custom { start, end } => {
                let start_date = NaiveDate::parse_from_str(start, "%Y-%m-%d").unwrap_or(today);
                let end_date = NaiveDate::parse_from_str(end, "%Y-%m-%d").unwrap_or(today);
                let mut dates = Vec::new();
                let mut curr = start_date;
                while curr <= end_date {
                    dates.push(curr.format("%Y-%m-%d").to_string());
                    curr += chrono::Duration::days(1);
                }
                dates
            }
        }
    }

    /// Read global settings
    pub fn get_settings(&self) -> TelemetrySettings {
        self.state.read().unwrap().settings.clone()
    }

    /// Update global settings
    pub fn update_settings(&self, settings: TelemetrySettings) -> Result<(), String> {
        self.state.write().unwrap().settings = settings;
        self.save_state()
    }

    /// Get export history records
    pub fn get_export_history(&self) -> Vec<ExportRecord> {
        self.state.read().unwrap().export_history.clone()
    }

    /// Add an export record to the history log
    pub fn add_export_record(&self, record: ExportRecord) -> Result<(), String> {
        let mut state = self.state.write().unwrap();
        state.export_history.insert(0, record);
        drop(state);
        self.save_state()
    }

    /// Remove an export record from history
    pub fn delete_export_record(&self, id: &str) -> Result<(), String> {
        let mut state = self.state.write().unwrap();
        state.export_history.retain(|r| r.id != id);
        drop(state);
        self.save_state()
    }
}
