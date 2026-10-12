//! On-disk cache for text extracted from Google Drive files.
//! Keyed by (file id + modifiedTime) so an edited file is re-fetched automatically.
//! Lives only on this laptop, in the app data dir. Never uploaded anywhere.

use sha2::{Digest, Sha256};
use std::path::PathBuf;
use tauri::Manager;

fn cache_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("drive-cache");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// Hash the key so callers can't escape the cache dir with `../` tricks.
fn path_for(app: &tauri::AppHandle, key: &str) -> Result<PathBuf, String> {
    let digest = Sha256::digest(key.as_bytes());
    let name: String = digest.iter().map(|b| format!("{b:02x}")).collect();
    Ok(cache_dir(app)?.join(format!("{name}.txt")))
}

#[tauri::command]
pub fn cache_get(app: tauri::AppHandle, key: String) -> Result<Option<String>, String> {
    let path = path_for(&app, &key)?;
    match std::fs::read_to_string(path) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn cache_put(app: tauri::AppHandle, key: String, value: String) -> Result<(), String> {
    std::fs::write(path_for(&app, &key)?, value).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cache_clear(app: tauri::AppHandle) -> Result<(), String> {
    let dir = cache_dir(&app)?;
    std::fs::remove_dir_all(&dir).map_err(|e| e.to_string())
}
