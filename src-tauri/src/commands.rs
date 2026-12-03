//! Commands the UI calls through `invoke`. Each one is a thin wrapper over lifehq-core.

use std::path::PathBuf;

use lifehq_core::{find_audio_files, AudioFile, Entry, Vault};
use tauri::ipc::{InvokeBody, Request, Response};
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

/// Sends a binary file back as raw bytes (an ArrayBuffer in the UI).
#[tauri::command]
pub fn vault_read_bytes(state: State<AppState>, path: String) -> CmdResult<Response> {
    with_vault(&state, |v| v.read_bytes(&path)).map(Response::new)
}

/// Receives a binary file as the raw request body; its vault path is in a header.
#[tauri::command]
pub fn vault_write_bytes(state: State<AppState>, request: Request) -> CmdResult<()> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected raw bytes".into());
    };
    let path = request
        .headers()
        .get("x-vault-path")
        .and_then(|v| v.to_str().ok())
        .map(decode_path)
        .ok_or("missing x-vault-path header")?;
    with_vault(&state, |v| v.write_bytes(&path, bytes))
}

/// Undoes the UI's encodeURIComponent (headers must be ASCII).
fn decode_path(encoded: &str) -> String {
    let bytes = encoded.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        let hex = bytes
            .get(i + 1..i + 3)
            .and_then(|h| std::str::from_utf8(h).ok());
        match (bytes[i], hex.and_then(|h| u8::from_str_radix(h, 16).ok())) {
            (b'%', Some(byte)) => {
                out.push(byte);
                i += 3;
            }
            (b, _) => {
                out.push(b);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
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
