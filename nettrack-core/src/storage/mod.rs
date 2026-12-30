use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufReader, BufWriter};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, RwLock};

use chrono::{Local, NaiveDate, Timelike};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

use crate::diagnostics::{log_event, LogCategory, LogLevel};
use crate::models::{
    AppUsage, DailyTelemetry, DatabaseBackupRecord, DateRangeFilter, ExportRecord,
    TelemetrySettings,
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
    #[serde(default)]
    pub foreground_time_ms: Option<u64>,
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

/// Complete portable database backup bundle
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DatabaseBackupBundle {
    pub version: u32,
    pub exported_at: String,
    pub state: PersistentState,
    pub days: Vec<DayBucket>,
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
    db: Mutex<Connection>,
    state: RwLock<PersistentState>,
    today_cache: RwLock<DayBucket>,
}

impl TelemetryStorage {
    /// Initialize storage in a specific base directory
    pub fn new(mut data_dir: PathBuf) -> Result<Self, String> {
        // Ensure data_dir is writable; if not, try fallback paths (especially crucial on Android)
        if fs::create_dir_all(&data_dir).is_err() {
            let original = data_dir.clone();
            let fallback = Self::default_storage_dir();
            if fs::create_dir_all(&fallback).is_ok() {
                log_event(
                    LogCategory::Storage,
                    LogLevel::Warn,
                    format!(
                        "Primary storage dir {:?} not writable; falling back to {:?}",
                        original, fallback
                    ),
                );
                data_dir = fallback;
            } else {
                let temp = std::env::temp_dir().join("nettrack_data");
                if fs::create_dir_all(&temp).is_ok() {
                    log_event(
                        LogCategory::Storage,
                        LogLevel::Warn,
                        format!(
                            "Default storage dir {:?} not writable; falling back to temp {:?}",
                            fallback, temp
                        ),
                    );
                    data_dir = temp;
                } else {
                    data_dir = std::env::temp_dir();
                    let _ = fs::create_dir_all(&data_dir);
                    log_event(
                        LogCategory::Storage,
                        LogLevel::Warn,
                        format!("Using OS temp dir {:?} for storage", data_dir),
                    );
                }
            }
        }

        let state_file = data_dir.join("state.json");
        let state = if state_file.exists() {
            match File::open(&state_file) {
                Ok(f) => match serde_json::from_reader(BufReader::new(f)) {
                    Ok(parsed) => parsed,
                    Err(e) => {
                        log_event(
                            LogCategory::Storage,
                            LogLevel::Warn,
                            format!(
                                "Corrupt state.json at {:?} ({}); falling back to default state",
                                state_file, e
                            ),
                        );
                        PersistentState::default()
                    }
                },
                Err(e) => {
                    log_event(
                        LogCategory::Storage,
                        LogLevel::Warn,
                        format!("Failed to read state.json at {:?} ({}); using defaults", state_file, e),
                    );
                    PersistentState::default()
                }
            }
        } else {
            PersistentState::default()
        };

        let db_path = data_dir.join("nettrack.db");
        let conn = Self::open_verified_db(&db_path)?;

        let today_str = Local::now().format("%Y-%m-%d").to_string();
        let db_mutex = Mutex::new(conn);

        // Migrate legacy day_*.json files into SQLite if SQLite is empty
        Self::migrate_json_days_to_db(&data_dir, &db_mutex);

        let today_bucket = Self::load_bucket_from_db(&db_mutex, &today_str).unwrap_or(DayBucket {
            date: today_str,
            ..Default::default()
        });

        Ok(Self {
            data_dir,
            db: db_mutex,
            state: RwLock::new(state),
            today_cache: RwLock::new(today_bucket),
        })
    }

    const CURRENT_SCHEMA_VERSION: i64 = 1;

    /// Ordered transactional SQLite migrations.
    /// Append new (target_version, sql) entries here when evolving the schema.
    const MIGRATIONS: &'static [(i64, &'static str)] = &[(
        1,
        "CREATE TABLE IF NOT EXISTS daily_buckets (
             date TEXT PRIMARY KEY,
             total_rx_bytes INTEGER NOT NULL,
             total_tx_bytes INTEGER NOT NULL,
             hourly_rx TEXT NOT NULL,
             hourly_tx TEXT NOT NULL
         );
         CREATE TABLE IF NOT EXISTS app_daily_usage (
             date TEXT NOT NULL,
             package_name TEXT NOT NULL,
             app_name TEXT NOT NULL,
             rx_bytes INTEGER NOT NULL,
             tx_bytes INTEGER NOT NULL,
             total_bytes INTEGER NOT NULL,
             last_seen_millis INTEGER NOT NULL,
             foreground_time_ms INTEGER,
             PRIMARY KEY (date, package_name)
         );",
    )];

    fn open_verified_db(db_path: &Path) -> Result<Connection, String> {
        let first_attempt = Connection::open(db_path)
            .map_err(|e| format!("Failed to open SQLite database: {}", e))
            .and_then(|conn| {
                Self::check_db_integrity(&conn)?;
                Self::init_db_schema(&conn)?;
                Ok(conn)
            });

        match first_attempt {
            Ok(conn) => Ok(conn),
            Err(err) if db_path.exists() => {
                let quarantined = Self::quarantine_corrupt_db(db_path)?;
                log_event(
                    LogCategory::Storage,
                    LogLevel::Error,
                    format!(
                        "SQLite database {:?} failed check ({}); quarantined to {:?} and recreated fresh DB",
                        db_path, err, quarantined
                    ),
                );
                let fresh = Connection::open(db_path)
                    .map_err(|e| format!("Failed to recreate SQLite database: {}", e))?;
                Self::init_db_schema(&fresh)?;
                Ok(fresh)
            }
            Err(err) => Err(err),
        }
    }

    fn check_db_integrity(conn: &Connection) -> Result<(), String> {
        let result: String = conn
            .query_row("PRAGMA quick_check(1)", [], |row| row.get(0))
            .map_err(|e| format!("SQLite integrity check failed: {}", e))?;
        if result.eq_ignore_ascii_case("ok") {
            Ok(())
        } else {
            Err(format!("SQLite integrity check reported: {}", result))
        }
    }

    fn quarantine_corrupt_db(db_path: &Path) -> Result<PathBuf, String> {
        let ts = Local::now().format("%Y%m%d_%H%M%S_%3f").to_string();
        let quarantine_name = format!("nettrack.db.corrupt-{}", ts);
        let quarantine_path = db_path
            .parent()
            .unwrap_or_else(|| Path::new("."))
            .join(&quarantine_name);
        fs::rename(db_path, &quarantine_path)
            .map_err(|e| format!("Failed to quarantine corrupt database: {}", e))?;
        for suffix in ["-wal", "-shm"] {
            let sidecar = PathBuf::from(format!("{}{}", db_path.display(), suffix));
            if sidecar.exists() {
                let sidecar_dest = PathBuf::from(format!("{}{}", quarantine_path.display(), suffix));
                let _ = fs::rename(&sidecar, &sidecar_dest);
            }
        }
        Ok(quarantine_path)
    }

    fn init_db_schema(conn: &Connection) -> Result<(), String> {
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;",
        )
        .map_err(|e| format!("SQLite pragma init failed: {}", e))?;

        Self::run_migrations(conn)
    }

    fn run_migrations(conn: &Connection) -> Result<(), String> {
        let current: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap_or(0);

        for &(target_version, sql) in Self::MIGRATIONS {
            if current < target_version {
                conn.execute_batch(&format!(
                    "BEGIN IMMEDIATE;
                     {}
                     PRAGMA user_version = {};
                     COMMIT;",
                    sql, target_version
                ))
                .map_err(|e| {
                    let _ = conn.execute_batch("ROLLBACK;");
                    format!("SQLite migration to v{} failed: {}", target_version, e)
                })?;
            }
        }
        Ok(())
    }

    /// Return the current SQLite schema user_version
    pub fn get_schema_version(&self) -> i64 {
        let Ok(conn) = self.db.lock() else {
            return 0;
        };
        conn.query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap_or(0)
    }

    fn migrate_json_days_to_db(data_dir: &Path, db: &Mutex<Connection>) {
        let count: i64 = {
            let Ok(conn) = db.lock() else { return };
            conn.query_row("SELECT COUNT(*) FROM daily_buckets", [], |r| r.get(0))
                .unwrap_or(0)
        };
        if count > 0 {
            return;
        }
        if let Ok(entries) = fs::read_dir(data_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    if name.starts_with("day_") && name.ends_with(".json") {
                        if let Ok(f) = File::open(&path) {
                            if let Ok(bucket) = serde_json::from_reader::<_, DayBucket>(BufReader::new(f)) {
                                let _ = Self::save_bucket_to_db(db, &bucket);
                            }
                        }
                    }
                }
            }
        }
    }

    fn save_bucket_to_db(db: &Mutex<Connection>, bucket: &DayBucket) -> Result<(), String> {
        let mut conn = db.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;

        let hourly_rx_json = serde_json::to_string(&bucket.hourly_rx).unwrap_or_else(|_| "[]".into());
        let hourly_tx_json = serde_json::to_string(&bucket.hourly_tx).unwrap_or_else(|_| "[]".into());

        tx.execute(
            "INSERT INTO daily_buckets (date, total_rx_bytes, total_tx_bytes, hourly_rx, hourly_tx)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(date) DO UPDATE SET
               total_rx_bytes = excluded.total_rx_bytes,
               total_tx_bytes = excluded.total_tx_bytes,
               hourly_rx = excluded.hourly_rx,
               hourly_tx = excluded.hourly_tx",
            params![
                bucket.date,
                bucket.total_rx_bytes as i64,
                bucket.total_tx_bytes as i64,
                hourly_rx_json,
                hourly_tx_json
            ],
        )
        .map_err(|e| e.to_string())?;

        for app in bucket.apps.values() {
            tx.execute(
                "INSERT INTO app_daily_usage
                    (date, package_name, app_name, rx_bytes, tx_bytes, total_bytes, last_seen_millis, foreground_time_ms)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                 ON CONFLICT(date, package_name) DO UPDATE SET
                   app_name = excluded.app_name,
                   rx_bytes = excluded.rx_bytes,
                   tx_bytes = excluded.tx_bytes,
                   total_bytes = excluded.total_bytes,
                   last_seen_millis = excluded.last_seen_millis,
                   foreground_time_ms = COALESCE(excluded.foreground_time_ms, app_daily_usage.foreground_time_ms)",
                params![
                    bucket.date,
                    app.package_name,
                    app.app_name,
                    app.rx_bytes as i64,
                    app.tx_bytes as i64,
                    app.total_bytes as i64,
                    app.last_seen_millis,
                    app.foreground_time_ms.map(|v| v as i64)
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    }

    fn load_bucket_from_db(db: &Mutex<Connection>, date_str: &str) -> Option<DayBucket> {
        let conn = db.lock().ok()?;
        let row = conn
            .query_row(
                "SELECT total_rx_bytes, total_tx_bytes, hourly_rx, hourly_tx FROM daily_buckets WHERE date = ?1",
                params![date_str],
                |r| {
                    let rx: i64 = r.get(0)?;
                    let tx: i64 = r.get(1)?;
                    let hrx: String = r.get(2)?;
                    let htx: String = r.get(3)?;
                    Ok((rx.max(0) as u64, tx.max(0) as u64, hrx, htx))
                },
            )
            .ok()?;

        let hourly_rx: [u64; 24] = serde_json::from_str(&row.2).unwrap_or([0; 24]);
        let hourly_tx: [u64; 24] = serde_json::from_str(&row.3).unwrap_or([0; 24]);

        let mut apps = HashMap::new();
        if let Ok(mut stmt) = conn.prepare(
            "SELECT package_name, app_name, rx_bytes, tx_bytes, total_bytes, last_seen_millis, foreground_time_ms
             FROM app_daily_usage WHERE date = ?1",
        ) {
            if let Ok(rows) = stmt.query_map(params![date_str], |r| {
                let fg: Option<i64> = r.get(6)?;
                Ok(AppDailyRecord {
                    package_name: r.get(0)?,
                    app_name: r.get(1)?,
                    rx_bytes: r.get::<_, i64>(2)?.max(0) as u64,
                    tx_bytes: r.get::<_, i64>(3)?.max(0) as u64,
                    total_bytes: r.get::<_, i64>(4)?.max(0) as u64,
                    last_seen_millis: r.get(5)?,
                    foreground_time_ms: fg.map(|v| v.max(0) as u64),
                })
            }) {
                for app in rows.flatten() {
                    apps.insert(app.package_name.clone(), app);
                }
            }
        }

        Some(DayBucket {
            date: date_str.to_string(),
            total_rx_bytes: row.0,
            total_tx_bytes: row.1,
            hourly_rx,
            hourly_tx,
            apps,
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

    /// Persist today's day bucket to SQLite
    pub fn save_today_bucket(&self) -> Result<(), String> {
        let bucket = self.today_cache.read().map_err(|e| e.to_string())?.clone();
        Self::save_bucket_to_db(&self.db, &bucket)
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

        // Date rollover check + atomic daily backup
        let mut rollover_backup_date: Option<String> = None;
        if bucket.date != today_str {
            if let Err(err) = Self::save_bucket_to_db(&self.db, &bucket) {
                eprintln!("[nettrack-core] Failed saving bucket on rollover: {}", err);
            }
            rollover_backup_date = Some(bucket.date.clone());
            // Reset to new day while holding the lock so concurrent callers cannot double-rollover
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

        // 3. Attribute per-app usage:
        //    - If the OS driver reports real per-app byte totals (e.g. Android NetworkStatsManager),
        //      use those exact totals directly.
        //    - Otherwise (Windows socket-table attribution), distribute system delta by connection count.
        let has_direct_app_bytes = active_apps.iter().any(|a| a.rx_bytes > 0 || a.tx_bytes > 0);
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
                    foreground_time_ms: app.foreground_time_ms,
                });

            app_entry.last_seen_millis = now_millis;
            if let Some(fg) = app.foreground_time_ms {
                app_entry.foreground_time_ms = Some(fg);
            }
            if !app.app_name.is_empty() {
                app_entry.app_name = app.app_name.clone();
            }

            if has_direct_app_bytes {
                app_entry.rx_bytes = app_entry.rx_bytes.max(app.rx_bytes);
                app_entry.tx_bytes = app_entry.tx_bytes.max(app.tx_bytes);
                app_entry.total_bytes = app_entry.rx_bytes.saturating_add(app_entry.tx_bytes);
            } else if (delta_rx > 0 || delta_tx > 0) && total_conns > 0 {
                let conns = app.connection_count.max(1) as u64;
                let app_rx = (delta_rx * conns) / (total_conns as u64);
                let app_tx = (delta_tx * conns) / (total_conns as u64);

                app_entry.rx_bytes = app_entry.rx_bytes.saturating_add(app_rx);
                app_entry.tx_bytes = app_entry.tx_bytes.saturating_add(app_tx);
                app_entry.total_bytes = app_entry.rx_bytes.saturating_add(app_entry.tx_bytes);
            }
        }

        drop(bucket);

        // Write rollover backup atomically after releasing today_cache lock
        if let Some(old_date) = rollover_backup_date {
            let auto_dir = self.get_backup_dir();
            if let Ok(bundle) = self.export_database_bundle() {
                let auto_path = auto_dir.join(format!("NetTrack_AutoBackup_{}.json", old_date));
                let tmp_path = auto_dir.join(format!("NetTrack_AutoBackup_{}.json.tmp", old_date));
                if let Ok(json) = serde_json::to_string_pretty(&bundle) {
                    if fs::write(&tmp_path, json.as_bytes()).is_ok() {
                        let _ = fs::rename(&tmp_path, &auto_path);
                    }
                }
            }
        }

        // Skip redundant SQLite bucket writes on idle zero-delta ticks (saves flash wear & battery)
        if delta_rx > 0 || delta_tx > 0 || has_direct_app_bytes {
            if let Err(err) = self.save_state() {
                eprintln!("[nettrack-core] Failed saving state: {}", err);
            }
            if let Err(err) = self.save_today_bucket() {
                eprintln!("[nettrack-core] Failed saving today bucket: {}", err);
            }
        }

        Ok((delta_rx, delta_tx))
    }

    /// Resolve user's Documents\NetTrack base folder on desktop (or internal fallback)
    fn desktop_documents_nettrack_dir() -> Option<PathBuf> {
        #[cfg(not(target_os = "android"))]
        {
            if let Ok(home) = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")) {
                let docs = Path::new(&home).join("Documents").join("NetTrack");
                if fs::create_dir_all(&docs).is_ok() {
                    return Some(docs);
                }
            }
        }
        None
    }

    /// Get dedicated reports export directory (Documents\NetTrack\Reports on Windows)
    pub fn get_export_dir(&self) -> PathBuf {
        if let Some(base) = Self::desktop_documents_nettrack_dir() {
            let dir = base.join("Reports");
            if fs::create_dir_all(&dir).is_ok() {
                return dir;
            }
        }
        let dir = self.data_dir.join("exports");
        let _ = fs::create_dir_all(&dir);
        dir
    }

    /// Get dedicated database backup directory (Documents\NetTrack\Backups on Windows)
    pub fn get_backup_dir(&self) -> PathBuf {
        if let Some(base) = Self::desktop_documents_nettrack_dir() {
            let dir = base.join("Backups");
            if fs::create_dir_all(&dir).is_ok() {
                return dir;
            }
        }
        let dir = self.data_dir.join("backups");
        let _ = fs::create_dir_all(&dir);
        dir
    }

    /// Return the internal storage directory path
    pub fn get_data_dir(&self) -> &Path {
        &self.data_dir
    }

    /// Collect all persisted DayBuckets from SQLite + active today_cache
    pub fn export_database_bundle(&self) -> Result<DatabaseBackupBundle, String> {
        let state = self.state.read().map_err(|e| e.to_string())?.clone();
        let today = self.today_cache.read().map_err(|e| e.to_string())?.clone();

        let mut days_map: HashMap<String, DayBucket> = HashMap::new();
        let dates: Vec<String> = {
            let conn = self.db.lock().map_err(|e| e.to_string())?;
            let mut stmt = conn
                .prepare("SELECT date FROM daily_buckets ORDER BY date ASC")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |r| r.get::<_, String>(0))
                .map_err(|e| e.to_string())?;
            rows.flatten().collect()
        };

        for d in dates {
            if let Some(bucket) = Self::load_bucket_from_db(&self.db, &d) {
                days_map.insert(d, bucket);
            }
        }
        days_map.insert(today.date.clone(), today);

        let mut days: Vec<DayBucket> = days_map.into_values().collect();
        days.sort_by(|a, b| a.date.cmp(&b.date));

        Ok(DatabaseBackupBundle {
            version: 1,
            exported_at: Local::now().format("%Y-%m-%d %H:%M:%S").to_string(),
            state,
            days,
        })
    }

    /// Export full database backup to a JSON file in Backups/
    pub fn export_database_to_file(&self, custom_dir: Option<PathBuf>) -> Result<DatabaseBackupRecord, String> {
        let bundle = self.export_database_bundle()?;
        let backup_dir = custom_dir.unwrap_or_else(|| self.get_backup_dir());
        let _ = fs::create_dir_all(&backup_dir);

        let now = Local::now();
        let ts = now.format("%Y%m%d_%H%M%S").to_string();
        let file_name = format!("NetTrack_Backup_{}.json", ts);
        let file_path = backup_dir.join(&file_name);

        let json = serde_json::to_string_pretty(&bundle)
            .map_err(|e| format!("Failed to serialize database backup: {}", e))?;
        fs::write(&file_path, json.as_bytes())
            .map_err(|e| format!("Failed to write database backup: {}", e))?;

        let apps_count: usize = bundle.days.iter().map(|d| d.apps.len()).sum();

        Ok(DatabaseBackupRecord {
            file_name,
            file_path: file_path.to_string_lossy().to_string(),
            created_at: now.format("%Y-%m-%d %H:%M:%S").to_string(),
            size_bytes: json.len() as u64,
            days_count: bundle.days.len(),
            apps_count,
        })
    }

    /// Import and restore a full database backup from JSON content.
    /// Validates schema version, dates, and duplicates before modifying any state,
    /// and writes all day buckets inside a single SQLite transaction.
    pub fn import_database_from_json(&self, json_str: &str) -> Result<DatabaseBackupRecord, String> {
        if json_str.trim().is_empty() {
            return Err("Backup file is empty".to_string());
        }

        let mut bundle: DatabaseBackupBundle = serde_json::from_str(json_str)
            .map_err(|e| format!("Invalid NetTrack database backup JSON: {}", e))?;

        // 1. Validate backup format version
        let max_version = Self::CURRENT_SCHEMA_VERSION as u32;
        if bundle.version == 0 || bundle.version > max_version {
            return Err(format!(
                "Unsupported backup schema version {} (supported: 1..={})",
                bundle.version, max_version
            ));
        }

        // 2. Validate dates, duplicates, and compute record counts before touching DB/state
        let mut seen_dates = std::collections::HashSet::with_capacity(bundle.days.len());
        let mut apps_count = 0usize;
        for day in &bundle.days {
            if NaiveDate::parse_from_str(&day.date, "%Y-%m-%d").is_err() {
                return Err(format!(
                    "Invalid date '{}' in backup (expected YYYY-MM-DD)",
                    day.date
                ));
            }
            if !seen_dates.insert(&day.date) {
                return Err(format!(
                    "Duplicate date '{}' found in backup",
                    day.date
                ));
            }
            apps_count = apps_count.saturating_add(day.apps.len());
        }

        // 3. Clamp polling interval to a safe range so imported settings cannot stall the worker
        if bundle.state.settings.polling_interval_secs == 0 {
            bundle.state.settings.polling_interval_secs = 60;
        } else if bundle.state.settings.polling_interval_secs > 3600 {
            bundle.state.settings.polling_interval_secs = 3600;
        }

        // 4. Write all day buckets atomically in a single SQLite transaction
        {
            let mut conn = self.db.lock().map_err(|e| e.to_string())?;
            let tx = conn.transaction().map_err(|e| e.to_string())?;

            for day in &bundle.days {
                let hourly_rx_json =
                    serde_json::to_string(&day.hourly_rx).unwrap_or_else(|_| "[]".into());
                let hourly_tx_json =
                    serde_json::to_string(&day.hourly_tx).unwrap_or_else(|_| "[]".into());

                tx.execute(
                    "INSERT INTO daily_buckets (date, total_rx_bytes, total_tx_bytes, hourly_rx, hourly_tx)
                     VALUES (?1, ?2, ?3, ?4, ?5)
                     ON CONFLICT(date) DO UPDATE SET
                       total_rx_bytes = excluded.total_rx_bytes,
                       total_tx_bytes = excluded.total_tx_bytes,
                       hourly_rx = excluded.hourly_rx,
                       hourly_tx = excluded.hourly_tx",
                    params![
                        day.date,
                        day.total_rx_bytes as i64,
                        day.total_tx_bytes as i64,
                        hourly_rx_json,
                        hourly_tx_json
                    ],
                )
                .map_err(|e| format!("Failed restoring bucket '{}': {}", day.date, e))?;

                for app in day.apps.values() {
                    tx.execute(
                        "INSERT INTO app_daily_usage
                            (date, package_name, app_name, rx_bytes, tx_bytes, total_bytes, last_seen_millis, foreground_time_ms)
                         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                         ON CONFLICT(date, package_name) DO UPDATE SET
                           app_name = excluded.app_name,
                           rx_bytes = excluded.rx_bytes,
                           tx_bytes = excluded.tx_bytes,
                           total_bytes = excluded.total_bytes,
                           last_seen_millis = excluded.last_seen_millis,
                           foreground_time_ms = COALESCE(excluded.foreground_time_ms, app_daily_usage.foreground_time_ms)",
                        params![
                            day.date,
                            app.package_name,
                            app.app_name,
                            app.rx_bytes as i64,
                            app.tx_bytes as i64,
                            app.total_bytes as i64,
                            app.last_seen_millis,
                            app.foreground_time_ms.map(|v| v as i64)
                        ],
                    )
                    .map_err(|e| {
                        format!(
                            "Failed restoring app '{}' on '{}': {}",
                            app.package_name, day.date, e
                        )
                    })?;
                }
            }

            tx.commit()
                .map_err(|e| format!("Failed committing restored backup transaction: {}", e))?;
        }

        // 5. Commit settings/export history and refresh today_cache after DB commit succeeds
        {
            let mut state = self.state.write().map_err(|e| e.to_string())?;
            *state = bundle.state.clone();
        }
        self.save_state()?;

        let today_str = Local::now().format("%Y-%m-%d").to_string();
        if let Some(today_day) = bundle.days.iter().find(|d| d.date == today_str) {
            if let Ok(mut today) = self.today_cache.write() {
                *today = today_day.clone();
            }
        }

        Ok(DatabaseBackupRecord {
            file_name: "Imported Backup".to_string(),
            file_path: self.data_dir.to_string_lossy().to_string(),
            created_at: bundle.exported_at,
            size_bytes: json_str.len() as u64,
            days_count: bundle.days.len(),
            apps_count,
        })
    }

    /// List available database backups in Backups/
    pub fn list_database_backups(&self) -> Vec<DatabaseBackupRecord> {
        let backup_dir = self.get_backup_dir();
        let mut list = Vec::new();
        if let Ok(entries) = fs::read_dir(&backup_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().and_then(|e| e.to_str()) == Some("json") {
                    if let Ok(meta) = fs::metadata(&path) {
                        let file_name = path
                            .file_name()
                            .and_then(|n| n.to_str())
                            .unwrap_or("backup.json")
                            .to_string();
                        list.push(DatabaseBackupRecord {
                            file_name,
                            file_path: path.to_string_lossy().to_string(),
                            created_at: String::new(),
                            size_bytes: meta.len(),
                            days_count: 0,
                            apps_count: 0,
                        });
                    }
                }
            }
        }
        list.sort_by(|a, b| b.file_name.cmp(&a.file_name));
        list
    }

    /// Sum total combined bytes across all days in the current YYYY-MM month
    pub fn get_current_month_total_bytes(&self) -> u64 {
        let month_prefix = Local::now().format("%Y-%m").to_string();
        let today = self.today_cache.read().unwrap().clone();
        let today_total = today.total_rx_bytes.saturating_add(today.total_tx_bytes);

        let mut db_total: u64 = 0;
        if let Ok(conn) = self.db.lock() {
            if let Ok(mut stmt) = conn.prepare(
                "SELECT date, total_rx_bytes, total_tx_bytes FROM daily_buckets WHERE date LIKE ?1",
            ) {
                let pattern = format!("{}%", month_prefix);
                if let Ok(rows) = stmt.query_map(params![pattern], |r| {
                    let d: String = r.get(0)?;
                    let rx = r.get::<_, i64>(1)?.max(0) as u64;
                    let tx = r.get::<_, i64>(2)?.max(0) as u64;
                    Ok((d, rx.saturating_add(tx)))
                }) {
                    for (d, total) in rows.flatten() {
                        if d != today.date {
                            db_total = db_total.saturating_add(total);
                        }
                    }
                }
            }
        }

        db_total.saturating_add(today_total)
    }

    /// Return authoritative system-level (RX, TX) totals from `daily_buckets`
    /// (plus live `today_cache` when today is in range), independent of per-app estimates.
    pub fn get_system_totals_for_filter(&self, filter: &DateRangeFilter) -> (u64, u64) {
        let today_bucket = self.today_cache.read().unwrap().clone();
        let today_str = today_bucket.date.clone();

        if let DateRangeFilter::Custom { start, end } = filter {
            let (norm_start, norm_end) = if start <= end {
                (start.as_str(), end.as_str())
            } else {
                (end.as_str(), start.as_str())
            };
            let mut rx_total: u64 = 0;
            let mut tx_total: u64 = 0;

            if let Ok(conn) = self.db.lock() {
                if let Ok(mut stmt) = conn.prepare(
                    "SELECT COALESCE(SUM(total_rx_bytes), 0), COALESCE(SUM(total_tx_bytes), 0)
                     FROM daily_buckets
                     WHERE date BETWEEN ?1 AND ?2 AND date != ?3",
                ) {
                    if let Ok((db_rx, db_tx)) = stmt.query_row(
                        params![norm_start, norm_end, today_str],
                        |row| {
                            Ok((
                                row.get::<_, i64>(0)?.max(0) as u64,
                                row.get::<_, i64>(1)?.max(0) as u64,
                            ))
                        },
                    ) {
                        rx_total = rx_total.saturating_add(db_rx);
                        tx_total = tx_total.saturating_add(db_tx);
                    }
                }
            }

            if today_str.as_str() >= norm_start && today_str.as_str() <= norm_end {
                rx_total = rx_total.saturating_add(today_bucket.total_rx_bytes);
                tx_total = tx_total.saturating_add(today_bucket.total_tx_bytes);
            }

            return (rx_total, tx_total);
        }

        let dates = self.resolve_dates_for_filter(filter);
        let mut rx_total: u64 = 0;
        let mut tx_total: u64 = 0;

        for date in dates {
            if let Some(bucket) = self.load_day_bucket(&date) {
                rx_total = rx_total.saturating_add(bucket.total_rx_bytes);
                tx_total = tx_total.saturating_add(bucket.total_tx_bytes);
            }
        }

        (rx_total, tx_total)
    }

    /// Aggregate authoritative system-level telemetry (RX/TX totals, 24h distribution,
    /// and peak hour) across the requested date range filter.
    pub fn get_telemetry_summary_for_filter(&self, filter: &DateRangeFilter) -> DailyTelemetry {
        if matches!(filter, DateRangeFilter::Today) {
            return self.get_today_telemetry();
        }

        let mut total_rx: u64 = 0;
        let mut total_tx: u64 = 0;
        let mut hourly = [0u64; 24];

        let label = match filter {
            DateRangeFilter::Today => unreachable!(),
            DateRangeFilter::Yesterday => "Yesterday".to_string(),
            DateRangeFilter::Last7Days => "Last 7 Days".to_string(),
            DateRangeFilter::Last30Days => "Last 30 Days".to_string(),
            DateRangeFilter::Custom { start, end } => format!("{} to {}", start, end),
        };

        let dates = match filter {
            DateRangeFilter::Custom { start, end } => {
                let (norm_start, norm_end) = if start <= end {
                    (start.as_str(), end.as_str())
                } else {
                    (end.as_str(), start.as_str())
                };
                let mut list: Vec<String> = Vec::new();
                if let Ok(conn) = self.db.lock() {
                    if let Ok(mut stmt) = conn.prepare(
                        "SELECT date FROM daily_buckets WHERE date BETWEEN ?1 AND ?2 ORDER BY date ASC",
                    ) {
                        if let Ok(rows) = stmt.query_map(params![norm_start, norm_end], |r| {
                            r.get::<_, String>(0)
                        }) {
                            list = rows.flatten().collect();
                        }
                    }
                }
                let today_str = self
                    .today_cache
                    .read()
                    .map(|t| t.date.clone())
                    .unwrap_or_default();
                if today_str.as_str() >= norm_start
                    && today_str.as_str() <= norm_end
                    && !list.iter().any(|d| d == &today_str)
                {
                    list.push(today_str);
                }
                list
            }
            _ => self.resolve_dates_for_filter(filter),
        };

        for date in dates {
            if let Some(bucket) = self.load_day_bucket(&date) {
                total_rx = total_rx.saturating_add(bucket.total_rx_bytes);
                total_tx = total_tx.saturating_add(bucket.total_tx_bytes);
                for h in 0..24 {
                    hourly[h] = hourly[h]
                        .saturating_add(bucket.hourly_rx[h])
                        .saturating_add(bucket.hourly_tx[h]);
                }
            }
        }

        let mut peak_hour = 0u8;
        let mut peak_hour_bytes = 0u64;
        for (h, &bytes) in hourly.iter().enumerate() {
            if bytes > peak_hour_bytes {
                peak_hour_bytes = bytes;
                peak_hour = h as u8;
            }
        }

        DailyTelemetry {
            date: label,
            total_rx_bytes: total_rx,
            total_tx_bytes: total_tx,
            total_combined_bytes: total_rx.saturating_add(total_tx),
            peak_hour,
            peak_hour_bytes,
            hourly_distribution: hourly.to_vec(),
        }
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

    /// Load DayBucket from SQLite for a specific date
    pub fn load_day_bucket(&self, date_str: &str) -> Option<DayBucket> {
        let today = self.today_cache.read().unwrap();
        if today.date == date_str {
            return Some(today.clone());
        }
        drop(today);

        Self::load_bucket_from_db(&self.db, date_str)
    }

    /// Query aggregated application usages across a date filter
    pub fn get_app_usages(&self, filter: &DateRangeFilter) -> Vec<AppUsage> {
        let mut map: HashMap<String, AppUsage> = HashMap::new();

        if let DateRangeFilter::Custom { start, end } = filter {
            let (norm_start, norm_end) = if start <= end {
                (start.as_str(), end.as_str())
            } else {
                (end.as_str(), start.as_str())
            };
            let today_bucket = self.today_cache.read().unwrap().clone();
            let today_str = today_bucket.date.clone();

            if let Ok(conn) = self.db.lock() {
                if let Ok(mut stmt) = conn.prepare(
                    "SELECT package_name, MAX(app_name), SUM(rx_bytes), SUM(tx_bytes), SUM(COALESCE(foreground_time_ms, 0))
                     FROM app_daily_usage
                     WHERE date BETWEEN ?1 AND ?2 AND date != ?3
                     GROUP BY package_name",
                ) {
                    if let Ok(rows) = stmt.query_map(
                        rusqlite::params![norm_start, norm_end, today_str],
                        |row| {
                            let pkg: String = row.get(0)?;
                            let app_name: String = row.get(1)?;
                            let rx: i64 = row.get(2)?;
                            let tx: i64 = row.get(3)?;
                            let fg: i64 = row.get(4)?;
                            let rx_u = rx.max(0) as u64;
                            let tx_u = tx.max(0) as u64;
                            Ok(AppUsage {
                                package_name: pkg,
                                app_name,
                                rx_bytes: rx_u,
                                tx_bytes: tx_u,
                                total_bytes: rx_u.saturating_add(tx_u),
                                connection_count: 0,
                                icon_base64: None,
                                foreground_time_ms: if fg > 0 { Some(fg as u64) } else { None },
                            })
                        },
                    ) {
                        for item in rows.flatten() {
                            map.insert(item.package_name.clone(), item);
                        }
                    }
                }
            }

            if today_str.as_str() >= norm_start && today_str.as_str() <= norm_end {
                for (pkg, record) in today_bucket.apps {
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
                    if let Some(fg) = record.foreground_time_ms {
                        entry.foreground_time_ms =
                            Some(entry.foreground_time_ms.unwrap_or(0).saturating_add(fg));
                    }
                    entry.rx_bytes = entry.rx_bytes.saturating_add(record.rx_bytes);
                    entry.tx_bytes = entry.tx_bytes.saturating_add(record.tx_bytes);
                    entry.total_bytes = entry.rx_bytes.saturating_add(entry.tx_bytes);
                }
            }

            let mut list: Vec<AppUsage> = map.into_values().collect();
            list.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes));
            return list;
        }

        let dates = self.resolve_dates_for_filter(filter);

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
                    if let Some(fg) = record.foreground_time_ms {
                        entry.foreground_time_ms = Some(entry.foreground_time_ms.unwrap_or(0).saturating_add(fg));
                    }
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
