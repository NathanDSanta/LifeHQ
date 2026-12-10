//! The LifeHQ desktop shell: windows, tray and the commands the UI calls.

mod commands;
mod graphics;
mod settings;
mod tray;
mod windows;

use std::sync::Mutex;

use lifehq_core::Vault;
use tauri::Manager;

/// Shared state: the vault folder currently open.
pub struct AppState {
    pub vault: Mutex<Vault>,
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let vault_path = settings::load_vault_path(app.handle());
            app.manage(AppState {
                vault: Mutex::new(Vault::new(vault_path)),
            });
            let hub_graphics = graphics::load(app.handle());
            app.manage(graphics::GraphicsState(Mutex::new(hub_graphics)));
            tray::create(app.handle())?;
            Ok(())
        })
        .on_window_event(windows::hide_main_on_close)
        .invoke_handler(tauri::generate_handler![
            commands::vault_root,
            commands::vault_set_root,
            commands::vault_list,
            commands::vault_read,
            commands::vault_write,
            commands::vault_remove,
            commands::vault_exists,
            commands::vault_read_bytes,
            commands::vault_write_bytes,
            commands::music_scan,
            windows::hub_open,
            windows::companion_open,
            windows::companion_close,
            windows::youtube_open,
            windows::youtube_control,
            graphics::hub_graphics_get,
            graphics::hub_graphics_set,
        ])
        .run(tauri::generate_context!())
        .expect("error while running LifeHQ");
}
