//! The LifeHQ desktop shell: windows, tray and the commands the UI calls.

mod commands;
mod device;
mod games;
mod github;
mod google;
mod graphics;
mod hub_child;
mod hub_process;
mod places;
mod popouts;
mod settings;
mod sync;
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
    let context = tauri::generate_context!();
    if hub_child::wanted() {
        return hub_child::run(context);
    }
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
            app.manage(hub_process::HubProcess::default());
            hub_process::relay_events(app.handle());
            app.manage(sync::Hub::default());
            app.manage(google::GoogleState::default());
            app.manage(github::GitHubState::default());
            app.manage(popouts::Popouts::load(app.handle()));
            popouts::restore(app.handle());
            sync::restart(app.handle());
            sync::start_scheduler(app.handle().clone());
            tray::create(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            windows::hide_main_on_close(window, event);
            popouts::track(window, event);
        })
        .invoke_handler(tauri::generate_handler![
            commands::vault_root,
            commands::vault_set_root,
            commands::vault_list,
            commands::vault_read,
            commands::vault_write,
            commands::vault_remove,
            commands::vault_exists,
            commands::vault_rename,
            commands::vault_mkdir,
            commands::vault_reveal,
            commands::vault_delete,
            commands::app_reset,
            sync::sync_overview,
            sync::device_rename,
            sync::server_save,
            sync::server_check,
            sync::server_vaults,
            sync::server_backups,
            sync::sync_pair_new,
            sync::sync_pair_join,
            sync::sync_code,
            sync::sync_forget,
            sync::sync_options,
            sync::sync_now,
            sync::sync_status,
            sync::backup_passphrase,
            sync::backup_options,
            sync::backup_run,
            sync::backup_list,
            sync::backup_restore,
            sync::backup_delete_server,
            commands::vault_read_bytes,
            commands::vault_write_bytes,
            commands::music_scan,
            windows::hub_open,
            github::github_status,
            github::github_sign_in_start,
            github::github_sign_in_poll,
            github::github_sign_out,
            github::github_set_moves,
            github::github_repos,
            github::github_pulls,
            github::github_pull_commits,
            github::github_branches,
            github::github_commits,
            github::github_release,
            github::github_pull_pictures,
            google::google_status,
            google::google_set_client,
            google::google_connect,
            google::google_disconnect,
            google::google_set_write,
            google::google_calendars,
            google::google_events,
            google::google_push,
            places::geocode_search,
            places::geocode_reverse,
            popouts::dashboard_window_open,
            popouts::dashboard_window_close,
            popouts::dashboard_window_fullscreen,
            popouts::dashboard_window_screens,
            popouts::dashboard_window_place,
            popouts::main_focus,
            windows::companion_open,
            windows::companion_close,
            windows::youtube_open,
            windows::youtube_control,
            graphics::hub_graphics_get,
            graphics::hub_graphics_set,
        ])
        .run(context)
        .expect("error while running LifeHQ");
}
