use crate::db::{db_path, open_and_migrate, DbState};
use crate::file_utils;
use rusqlite::{Connection, OpenFlags};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

const SQLITE_HEADER: &[u8; 16] = b"SQLite format 3\0";
const MAX_ROLLING_SNAPSHOTS: usize = 5;
const REQUIRED_TABLES: &[&str] = &[
    "people",
    "income",
    "expense_categories",
    "expenses",
    "settings",
];

fn remove_wal_sidecars(db_file: &Path) {
    let mut wal = db_file.as_os_str().to_os_string();
    wal.push("-wal");
    let _ = fs::remove_file(PathBuf::from(wal));

    let mut shm = db_file.as_os_str().to_os_string();
    shm.push("-shm");
    let _ = fs::remove_file(PathBuf::from(shm));
}

pub fn validate_sqlite_backup(bytes: &[u8]) -> Result<(), String> {
    if bytes.len() < 100 || &bytes[..16] != SQLITE_HEADER {
        return Err("Selected file is not a valid SQLite database.".to_string());
    }

    let unique = format!(
        "expenshare-validate-{}-{}.db",
        std::process::id(),
        chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0)
    );
    let temp_path = std::env::temp_dir().join(unique);

    fs::write(&temp_path, bytes).map_err(|e| format!("Failed to stage backup for validation: {e}"))?;

    let check_result = (|| -> Result<(), String> {
        let conn = Connection::open_with_flags(
            &temp_path,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
        )
        .map_err(|_| "Selected backup file could not be opened as a SQLite database.".to_string())?;

        let integrity: String = conn
            .query_row("PRAGMA quick_check", [], |row| row.get(0))
            .map_err(|_| "Selected backup file failed integrity check.".to_string())?;
        if integrity.to_lowercase() != "ok" {
            return Err(format!("Backup file integrity check failed: {integrity}"));
        }

        let mut stmt = conn
            .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
            .map_err(|_| "Failed to inspect tables in backup file.".to_string())?;
        let found: HashSet<String> = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|_| "Failed to read tables in backup file.".to_string())?
            .filter_map(|r| r.ok())
            .collect();

        for required in REQUIRED_TABLES {
            if !found.contains(*required) {
                return Err(format!(
                    "Selected file is not a valid ExpenShare backup (missing '{required}' table)."
                ));
            }
        }

        Ok(())
    })();

    let _ = fs::remove_file(&temp_path);
    check_result
}

fn create_rolling_snapshot(app: &AppHandle, source: &Path, reason: &str) -> Result<(), String> {
    if !source.exists() {
        return Ok(());
    }

    let backups_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("backups");
    fs::create_dir_all(&backups_dir).map_err(|e| e.to_string())?;

    let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
    let dest = backups_dir.join(format!("auto-{reason}-{stamp}.db"));
    fs::copy(source, &dest).map_err(|e| format!("Failed to create safety snapshot: {e}"))?;

    // Prune older auto snapshots beyond MAX_ROLLING_SNAPSHOTS
    let mut entries: Vec<PathBuf> = fs::read_dir(&backups_dir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok().map(|entry| entry.path()))
        .filter(|p| {
            p.file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.starts_with("auto-") && n.ends_with(".db"))
                .unwrap_or(false)
        })
        .collect();

    entries.sort();
    if entries.len() > MAX_ROLLING_SNAPSHOTS {
        let remove_count = entries.len() - MAX_ROLLING_SNAPSHOTS;
        for old_path in entries.into_iter().take(remove_count) {
            let _ = fs::remove_file(old_path);
        }
    }

    Ok(())
}

#[tauri::command]
pub async fn backup_export(
    app: AppHandle,
    state: State<'_, DbState>,
) -> Result<Value, String> {
    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let default_name = format!("budget-tracker-backup-{}.db", today);

    let picked = app
        .dialog()
        .file()
        .set_title("Backup ExpenShare Data")
        .set_file_name(&default_name)
        .add_filter("ExpenShare Backup", &["db"])
        .blocking_save_file();

    let Some(picked) = picked else {
        return Ok(json!({ "canceled": true }));
    };

    let source = db_path(&app);

    if !source.exists() {
        let _ = open_and_migrate(&app);
    }

    // Safely export: checkpoint, close, read bytes, reopen.
    let db_bytes = {
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;

        guard
            .execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
            .map_err(|e| e.to_string())?;

        let placeholder = Connection::open_in_memory().map_err(|e| e.to_string())?;
        let old = std::mem::replace(&mut *guard, placeholder);
        drop(old);

        let bytes = fs::read(&source).map_err(|e| e.to_string())?;

        let reopened = open_and_migrate(&app);
        *guard = reopened;

        bytes
    };

    let file_path = file_utils::write_file_path(&app, &picked, &db_bytes)?;

    Ok(json!({ "canceled": false, "filePath": file_path }))
}

#[tauri::command]
pub async fn backup_restore(
    app: AppHandle,
    state: State<'_, DbState>,
) -> Result<Value, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Restore ExpenShare Data")
        .add_filter("ExpenShare Backup", &["db"])
        .blocking_pick_file();

    let Some(picked) = picked else {
        return Ok(json!({ "canceled": true }));
    };

    let backup_bytes = file_utils::read_file_path(&app, &picked)?;
    if backup_bytes.is_empty() {
        return Err("Selected backup file is empty or corrupted.".to_string());
    }

    // Validate SQLite format, integrity, and ExpenShare schema before touching live DB.
    validate_sqlite_backup(&backup_bytes)?;

    let target = db_path(&app);

    // Release connection, save rolling snapshot, remove WAL sidecars, overwrite DB, reopen.
    {
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        let _ = guard.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");

        let placeholder = Connection::open_in_memory().map_err(|e| e.to_string())?;
        let old = std::mem::replace(&mut *guard, placeholder);
        drop(old);

        if let Err(e) = create_rolling_snapshot(&app, &target, "pre-restore") {
            log::warn!("Could not create pre-restore snapshot: {e}");
        }

        remove_wal_sidecars(&target);
        fs::write(&target, &backup_bytes).map_err(|e| e.to_string())?;

        let reopened = open_and_migrate(&app);
        *guard = reopened;
    }

    Ok(json!({ "canceled": false, "restarted": true }))
}

#[tauri::command]
pub async fn backup_clear_database(
    app: AppHandle,
    state: State<'_, DbState>,
) -> Result<Value, String> {
    let target = db_path(&app);

    {
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        let _ = guard.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");

        let placeholder = Connection::open_in_memory().map_err(|e| e.to_string())?;
        let old = std::mem::replace(&mut *guard, placeholder);
        drop(old);

        remove_wal_sidecars(&target);
        if target.exists() {
            fs::remove_file(&target).map_err(|e| format!("Failed to remove database file: {e}"))?;
        }

        let fresh = open_and_migrate(&app);
        *guard = fresh;
    }

    Ok(json!({ "cleared": true }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_non_sqlite_bytes() {
        let err = validate_sqlite_backup(b"not a sqlite file").unwrap_err();
        assert!(err.contains("not a valid SQLite database"));
    }

    #[test]
    fn rejects_sqlite_missing_expenshare_tables() {
        let path = std::env::temp_dir().join(format!(
            "expenshare-test-empty-{}.db",
            std::process::id()
        ));
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute("CREATE TABLE unrelated (id INTEGER PRIMARY KEY)", [])
                .unwrap();
        }
        let bytes = fs::read(&path).unwrap();
        let _ = fs::remove_file(&path);

        let err = validate_sqlite_backup(&bytes).unwrap_err();
        assert!(err.contains("missing"));
    }

    #[test]
    fn accepts_valid_expenshare_schema_backup() {
        let path = std::env::temp_dir().join(format!(
            "expenshare-test-valid-{}.db",
            std::process::id()
        ));
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(
                "CREATE TABLE people (id INTEGER PRIMARY KEY);
                 CREATE TABLE income (id INTEGER PRIMARY KEY);
                 CREATE TABLE expense_categories (id INTEGER PRIMARY KEY);
                 CREATE TABLE expenses (id INTEGER PRIMARY KEY);
                 CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);",
            )
            .unwrap();
        }
        let bytes = fs::read(&path).unwrap();
        let _ = fs::remove_file(&path);

        assert!(validate_sqlite_backup(&bytes).is_ok());
    }
}
