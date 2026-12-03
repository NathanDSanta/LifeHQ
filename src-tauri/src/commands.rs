//! Commands the UI calls through `invoke`. Each one is a thin wrapper over lifehq-core.

use std::path::PathBuf;

use lifehq_core::{find_audio_files, AudioFile, Entry, Vault};
use tauri::{AppHandle, Manager, State};

use crate::{settings, AppState};

type CmdResult<T> = Result<T, String>;

fn with_vault<T>(
    state: &State<AppState>,
    f: impl FnOnce(&Vault) -> lifehq_core::Result<T>,
) -> CmdResult<T> {
    let vault = state.vault.lock().map_err(|e| e.to_string())?;
    f(&vault).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn vault_root(state: State<AppState>) -> CmdResult<String> {
    with_vault(&state, |v| Ok(v.root().to_string_lossy().into_owned()))
}

#[tauri::command]
pub fn vault_set_root(app: AppHandle, state: State<AppState>, path: String) -> CmdResult<()> {
    let path = PathBuf::from(path);
    settings::save_vault_path(&app, path.clone()).map_err(|e| e.to_string())?;
    *state.vault.lock().map_err(|e| e.to_string())? = Vault::new(path);
    Ok(())
}

#[tauri::command]
pub fn vault_list(state: State<AppState>, dir: String) -> CmdResult<Vec<Entry>> {
    with_vault(&state, |v| v.list(&dir))
}

#[tauri::command]
pub fn vault_read(state: State<AppState>, path: String) -> CmdResult<String> {
    with_vault(&state, |v| v.read(&path))
}

#[tauri::command]
pub fn vault_write(state: State<AppState>, path: String, content: String) -> CmdResult<()> {
    with_vault(&state, |v| v.write(&path, &content))
}

#[tauri::command]
pub fn vault_remove(state: State<AppState>, path: String) -> CmdResult<()> {
    with_vault(&state, |v| v.remove(&path))
}

#[tauri::command]
pub fn vault_exists(state: State<AppState>, path: String) -> CmdResult<bool> {
    with_vault(&state, |v| v.exists(&path))
}

/// Lists audio files in a folder and lets the UI play them through the asset protocol.
#[tauri::command]
pub fn music_scan(app: AppHandle, dir: String) -> CmdResult<Vec<AudioFile>> {
    let dir = PathBuf::from(dir);
    app.asset_protocol_scope()
        .allow_directory(&dir, true)
        .map_err(|e| e.to_string())?;
    find_audio_files(&dir).map_err(|e| e.to_string())
}
