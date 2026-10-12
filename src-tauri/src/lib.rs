//! Native side of CUBE Desktop AI.
//!
//! The Rust layer is deliberately thin. It only does what the webview can't do safely:
//! - `secrets`: read/write the OS keychain (Keychain on macOS, Credential Manager on Windows)
//! - `oauth`: run a one-shot loopback HTTP listener for the desktop OAuth (PKCE) redirect
//! - `system`: report OS, CPU architecture and total RAM so first-run can pick a model size
//! - `cache`: store extracted Google Drive text in the app data dir
//!
//! Everything else (Supabase, Ollama, Drive) is TypeScript in `src/`.

mod cache;
mod oauth;
mod secrets;
mod system;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            secrets::secret_get,
            secrets::secret_set,
            secrets::secret_delete,
            oauth::oauth_listen,
            system::system_info,
            cache::cache_get,
            cache::cache_put,
            cache::cache_clear,
        ])
        .run(tauri::generate_context!())
        .expect("error while running CUBE Desktop AI");
}
