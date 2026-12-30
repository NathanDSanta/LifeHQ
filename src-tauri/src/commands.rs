//! Commands the UI calls through `invoke`. Each one is a thin wrapper over lifehq-core.

use std::collections::HashMap;
use std::path::PathBuf;

use lifehq_core::{find_audio_files, AudioFile, Entry, Vault};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, State};

use crate::{settings, sync, AppState};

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
    sync::restart(&app); // sync settings belong to each vault folder
    Ok(())
}

#[tauri::command]
pub fn vault_list(state: State<AppState>, dir: String) -> CmdResult<Vec<Entry>> {
    with_vault(&state, |v| v.list(&dir))
}

#[tauri::command]
pub fn vault_times(state: State<AppState>) -> CmdResult<HashMap<String, u64>> {
    with_vault(&state, |v| v.times())
}

#[tauri::command]
pub fn vault_read(state: State<AppState>, path: String) -> CmdResult<String> {
    with_vault(&state, |v| v.read(&path))
}

#[tauri::command]
pub fn vault_write(
    app: AppHandle,
    state: State<AppState>,
    path: String,
    content: String,
) -> CmdResult<()> {
    let done = with_vault(&state, |v| v.write(&path, &content));
    sync::poke_for(&app, &path);
    done
}

#[tauri::command]
pub fn vault_remove(app: AppHandle, state: State<AppState>, path: String) -> CmdResult<()> {
    let done = with_vault(&state, |v| v.remove(&path));
    sync::poke(&app);
    done
}

#[tauri::command]
pub fn vault_exists(state: State<AppState>, path: String) -> CmdResult<bool> {
    with_vault(&state, |v| v.exists(&path))
}

#[tauri::command]
pub fn vault_rename(
    app: AppHandle,
    state: State<AppState>,
    from: String,
    to: String,
) -> CmdResult<()> {
    let done = with_vault(&state, |v| v.rename(&from, &to));
    sync::poke(&app);
    done
}

#[tauri::command]
pub fn vault_mkdir(state: State<AppState>, path: String) -> CmdResult<()> {
    with_vault(&state, |v| v.create_dir(&path))
}

/// Shows a note or folder in the system file manager.
#[tauri::command]
pub fn vault_reveal(app: AppHandle, state: State<AppState>, path: String) -> CmdResult<()> {
    use tauri_plugin_opener::OpenerExt;
    let full = with_vault(&state, |v| v.resolve(&path))?;
    app.opener()
        .reveal_item_in_dir(full)
        .map_err(|e| e.to_string())
}

/// Danger zone: moves the whole vault folder to the system trash and opens a fresh one.
#[tauri::command]
pub fn vault_delete(app: AppHandle, state: State<AppState>) -> CmdResult<()> {
    let root = with_vault(&state, |v| Ok(v.root().to_path_buf()))?;
    settings::check_deletable(&app, &root)?;
    trash::delete(&root).map_err(|e| format!("could not move the vault to the trash: {e}"))?;
    let fresh = settings::default_vault(&app);
    settings::save_vault_path(&app, fresh.clone()).map_err(|e| e.to_string())?;
    *state.vault.lock().map_err(|e| e.to_string())? = Vault::new(fresh);
    sync::restart(&app);
    Ok(())
}

/// Danger zone: forgets everything this computer saved for LifeHQ, except which
/// folder is the vault. The notes are never touched.
#[tauri::command]
pub fn app_reset(app: AppHandle, state: State<AppState>) -> CmdResult<()> {
    let root = with_vault(&state, |v| Ok(v.root().to_path_buf()))?;
    settings::forget_all(&app).map_err(|e| e.to_string())?;
    settings::save_vault_path(&app, root).map_err(|e| e.to_string())?;
    sync::restart(&app); // its pairing and keys were part of what was forgotten
    Ok(())
}

/// Sends a binary file back as raw bytes (an ArrayBuffer in the UI).
#[tauri::command]
pub fn vault_read_bytes(state: State<AppState>, path: String) -> CmdResult<Response> {
    with_vault(&state, |v| v.read_bytes(&path)).map(Response::new)
}

/// Receives a binary file as the raw request body; its vault path is in a header.
#[tauri::command]
pub fn vault_write_bytes(
    app: AppHandle,
    state: State<AppState>,
    request: Request,
) -> CmdResult<()> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected raw bytes".into());
    };
    let path = request
        .headers()
        .get("x-vault-path")
        .and_then(|v| v.to_str().ok())
        .map(decode_path)
        .ok_or("missing x-vault-path header")?;
    let done = with_vault(&state, |v| v.write_bytes(&path, bytes));
    sync::poke_for(&app, &path);
    done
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

/// A person's picture from their public Instagram profile.
#[tauri::command]
pub async fn instagram_picture(handle: String) -> Result<lifehq_core::github::Picture, String> {
    tauri::async_runtime::spawn_blocking(move || lifehq_core::instagram::picture(&handle))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}
