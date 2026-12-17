//! Sync and backup commands for the UI, and the background work: the sync engine and
//! scheduled backups. Heavy work (hashing, encryption, uploads) runs off the UI thread.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::Engine as _;
use lifehq_core::backup::{self, BackupKey, Summary, Unlock};
use lifehq_core::crypto::{pairing_code, parse_pairing_code, KdfParams, Key};
use lifehq_core::server::{RemoteBackup, RemoteVault, Server, ServerConfig};
use lifehq_core::sync::engine::{Engine, Event, Options, Status};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::device::{self, VaultConfig};
use crate::AppState;

type CmdResult<T> = Result<T, String>;

/// The running sync engine, if any.
#[derive(Default)]
pub struct Hub {
    engine: Mutex<Option<Engine>>,
    backing_up: AtomicBool,
}

fn text<E: std::fmt::Display>(error: E) -> String {
    error.to_string()
}

fn vault_root(app: &AppHandle) -> CmdResult<PathBuf> {
    let state = app.state::<AppState>();
    let vault = state.vault.lock().map_err(text)?;
    Ok(vault.root().to_path_buf())
}

fn b64() -> base64::engine::GeneralPurpose {
    base64::engine::general_purpose::STANDARD
}

fn group_key(config: &VaultConfig) -> Option<Key> {
    let bytes = b64().decode(config.sync.key.as_ref()?).ok()?;
    Some(Key(bytes.try_into().ok()?))
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
}

/// Stops the engine and starts a new one with the current settings (if sync is on).
pub fn restart(app: &AppHandle) {
    let hub = app.state::<Hub>();
    if let Some(old) = hub.engine.lock().expect("engine").take() {
        old.stop();
    }
    let Ok(root) = vault_root(app) else { return };
    let config = device::load_vault(app, &root);
    let Some(key) = group_key(&config).filter(|_| config.sync.enabled) else {
        let _ = app.emit("lifehq://sync-status", Status::default());
        return;
    };
    let device = device::load_device(app);
    let options = Options {
        root,
        key,
        device: device.id,
        name: device.name,
        port: config.sync.port,
        lan: config.sync.lan,
        server: Some(device.server).filter(|s| s.is_set()),
        manual: config.sync.manual,
        interval: Duration::from_secs(60),
    };
    let events = app.clone();
    let listener = Arc::new(move |event: Event| match event {
        Event::Status(status) => {
            let _ = events.emit("lifehq://sync-status", status);
        }
        Event::Changed(paths) => {
            let _ = events.emit("lifehq://vault-changed", paths);
        }
    });
    // The engine spawns its tasks on Tauri's own Tokio runtime.
    let runtime = tauri::async_runtime::handle();
    let _inside = runtime.inner().enter();
    *hub.engine.lock().expect("engine") = Some(Engine::start(options, listener));
}

/// The vault changed through the app: sync soon (unless it is a file that never syncs,
/// like the open tabs, which change all the time).
pub fn poke_for(app: &AppHandle, path: &str) {
    if !lifehq_core::sync::scan::not_synced(path) {
        poke(app);
    }
}

pub fn poke(app: &AppHandle) {
    // The hub process has no sync of its own: the app's sync picks up its writes.
    if let Some(relay) = crate::hub_child::get(app) {
        relay.send(&lifehq_core::hub::relay::Message::VaultChanged);
        return;
    }
    let Some(hub) = app.try_state::<Hub>() else {
        return;
    };
    let engine = hub.engine.lock().expect("engine");
    if let Some(engine) = engine.as_ref() {
        engine.changed();
    }
}

fn edit_vault_config(app: &AppHandle, change: impl FnOnce(&mut VaultConfig)) -> CmdResult<()> {
    let root = vault_root(app)?;
    let mut config = device::load_vault(app, &root);
    change(&mut config);
    device::save_vault(app, &root, &config).map_err(text)
}

// What the settings page shows. Secrets never go back to the UI, only whether they are set.

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Overview {
    device_name: String,
    server_url: String,
    server_token_set: bool,
    sync_enabled: bool,
    paired: bool,
    lan: bool,
    manual: Vec<String>,
    backup_key_set: bool,
    backup_folder: String,
    schedule: String,
    keep: usize,
    to_server: bool,
    last_backup: Option<u64>,
}

#[tauri::command]
pub fn sync_overview(app: AppHandle) -> CmdResult<Overview> {
    let root = vault_root(&app)?;
    let device = device::load_device(&app);
    let config = device::load_vault(&app, &root);
    let folder = config
        .backup
        .folder
        .clone()
        .unwrap_or_else(|| device::default_backup_folder(&app));
    Ok(Overview {
        device_name: device.name,
        server_url: device.server.url,
        server_token_set: !device.server.token.is_empty(),
        sync_enabled: config.sync.enabled,
        paired: config.sync.key.is_some(),
        lan: config.sync.lan,
        manual: config.sync.manual,
        backup_key_set: config.backup.key.is_some(),
        backup_folder: folder.to_string_lossy().into_owned(),
        schedule: config.backup.schedule,
        keep: config.backup.keep,
        to_server: config.backup.to_server,
        last_backup: config.backup.last,
    })
}

#[tauri::command]
pub fn device_rename(app: AppHandle, name: String) -> CmdResult<()> {
    let mut device = device::load_device(&app);
    let name = name.trim();
    if name.is_empty() {
        return Err("give this computer a name".into());
    }
    device.name = name.chars().take(40).collect();
    device::save_device(&app, &device).map_err(text)?;
    restart(&app);
    Ok(())
}

// The server.

/// Saves the address, and the token if a new one is given (empty: keep the old one).
#[tauri::command]
pub fn server_save(app: AppHandle, url: String, token: String) -> CmdResult<()> {
    let mut device = device::load_device(&app);
    device.server.url = url.trim().trim_end_matches('/').to_string();
    if !token.trim().is_empty() {
        device.server.token = token.trim().to_string();
    }
    if device.server.url.is_empty() {
        device.server = ServerConfig::default();
    }
    device::save_device(&app, &device).map_err(text)?;
    restart(&app);
    Ok(())
}

fn server(app: &AppHandle) -> CmdResult<Server> {
    let config = device::load_device(app).server;
    if !config.is_set() {
        return Err("set the server's address and token first".into());
    }
    Server::new(&config).map_err(text)
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> CmdResult<T> + Send + 'static,
) -> CmdResult<T> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(text)?
}

/// Checks the address and token; returns the server's version.
#[tauri::command]
pub async fn server_check(app: AppHandle) -> CmdResult<String> {
    let server = server(&app)?;
    blocking(move || server.check().map_err(text)).await
}

// Sync.

/// Starts a new sync group on this computer and returns its pairing code.
#[tauri::command]
pub fn sync_pair_new(app: AppHandle) -> CmdResult<String> {
    let key = Key::random();
    edit_vault_config(&app, |c| {
        c.sync.key = Some(b64().encode(key.0));
        c.sync.enabled = true;
    })?;
    restart(&app);
    Ok(pairing_code(&key))
}

/// Joins the group of another device, with the code it shows.
#[tauri::command]
pub fn sync_pair_join(app: AppHandle, code: String) -> CmdResult<()> {
    let key = parse_pairing_code(&code).map_err(text)?;
    edit_vault_config(&app, |c| {
        c.sync.key = Some(b64().encode(key.0));
        c.sync.enabled = true;
    })?;
    restart(&app);
    Ok(())
}

/// The pairing code again, to add another device.
#[tauri::command]
pub fn sync_code(app: AppHandle) -> CmdResult<String> {
    let config = device::load_vault(&app, &vault_root(&app)?);
    group_key(&config)
        .map(|k| pairing_code(&k))
        .ok_or_else(|| "this vault is not paired yet".into())
}

/// Danger zone: this computer leaves the sync group (files stay as they are).
#[tauri::command]
pub fn sync_forget(app: AppHandle) -> CmdResult<()> {
    edit_vault_config(&app, |c| {
        c.sync.key = None;
        c.sync.enabled = false;
    })?;
    restart(&app);
    Ok(())
}

#[tauri::command]
pub fn sync_options(
    app: AppHandle,
    enabled: bool,
    lan: bool,
    manual: Vec<String>,
) -> CmdResult<()> {
    let manual: Vec<String> = manual
        .into_iter()
        .map(|a| a.trim().to_string())
        .filter(|a| !a.is_empty())
        .collect();
    edit_vault_config(&app, |c| {
        c.sync.enabled = enabled && c.sync.key.is_some();
        c.sync.lan = lan;
        c.sync.manual = manual;
    })?;
    restart(&app);
    Ok(())
}

#[tauri::command]
pub fn sync_now(hub: State<Hub>) -> CmdResult<()> {
    match hub.engine.lock().map_err(text)?.as_ref() {
        Some(engine) => {
            engine.sync_now();
            Ok(())
        }
        None => Err("sync is off".into()),
    }
}

#[tauri::command]
pub fn sync_status(hub: State<Hub>) -> CmdResult<Status> {
    Ok(hub
        .engine
        .lock()
        .map_err(text)?
        .as_ref()
        .map(Engine::status)
        .unwrap_or_default())
}

// Backups.

/// Sets (or changes) the backup passphrase. Only the stretched key is kept on this computer.
#[tauri::command]
pub async fn backup_passphrase(app: AppHandle, passphrase: String) -> CmdResult<()> {
    let key = blocking(move || {
        BackupKey::from_passphrase(&passphrase, KdfParams::default()).map_err(text)
    })
    .await?;
    edit_vault_config(&app, |c| c.backup.key = Some(key))
}

#[tauri::command]
pub fn backup_options(
    app: AppHandle,
    folder: Option<String>,
    schedule: String,
    keep: usize,
    to_server: bool,
) -> CmdResult<()> {
    if !["off", "daily", "weekly"].contains(&schedule.as_str()) {
        return Err(format!("unknown schedule: {schedule}"));
    }
    edit_vault_config(&app, |c| {
        c.backup.folder = folder.filter(|f| !f.trim().is_empty()).map(PathBuf::from);
        c.backup.schedule = schedule;
        c.backup.keep = keep;
        c.backup.to_server = to_server;
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupDone {
    path: String,
    files: u64,
    bytes: u64,
    uploaded: bool,
    upload_error: Option<String>,
}

/// Makes a backup now: into the backup folder (or `file`, if given), and onto the server
/// if that is switched on.
#[tauri::command]
pub async fn backup_run(app: AppHandle, file: Option<String>) -> CmdResult<BackupDone> {
    let hub = app.state::<Hub>();
    if hub.backing_up.swap(true, Ordering::SeqCst) {
        return Err("a backup is already running".into());
    }
    let result = make_backup(&app, file.map(PathBuf::from)).await;
    app.state::<Hub>().backing_up.store(false, Ordering::SeqCst);
    result
}

async fn make_backup(app: &AppHandle, file: Option<PathBuf>) -> CmdResult<BackupDone> {
    let root = vault_root(app)?;
    let config = device::load_vault(app, &root);
    let key = config
        .backup
        .key
        .clone()
        .ok_or("set a backup passphrase first")?;
    let folder = backup_dir(app, &root, &config);
    let name = backup::file_name(SystemTime::now());
    let target = file.unwrap_or_else(|| folder.join(&name));
    let server = if config.backup.to_server {
        Some(server(app)?)
    } else {
        None
    };
    let keep = config.backup.keep;
    let (summary, uploaded, upload_error) = blocking({
        let (root, target, folder) = (root.clone(), target.clone(), folder.clone());
        move || {
            let summary = backup::write_backup_file(&root, &key, &target).map_err(text)?;
            if target.parent() == Some(folder.as_path()) {
                backup::prune_folder(&folder, keep).map_err(text)?;
            }
            let upload = server.map(|server| upload(&server, &root, &name, &target, keep));
            Ok((
                summary,
                upload.as_ref().is_some_and(Result::is_ok),
                upload.and_then(Result::err),
            ))
        }
    })
    .await?;
    edit_vault_config(app, |c| c.backup.last = Some(now_secs()))?;
    Ok(BackupDone {
        path: target.to_string_lossy().into_owned(),
        files: summary.files,
        bytes: summary.bytes,
        uploaded,
        upload_error,
    })
}

fn upload(server: &Server, root: &Path, name: &str, file: &Path, keep: usize) -> CmdResult<()> {
    let vault = device::vault_id(root).map_err(text)?;
    server.upload(&vault, name, file).map_err(text)?;
    if keep > 0 {
        for old in server
            .list_backups(&vault)
            .map_err(text)?
            .into_iter()
            .skip(keep)
        {
            server.delete(&vault, &old.name).map_err(text)?;
        }
    }
    Ok(())
}

/// Each vault gets its own folder inside the backup folder, named after the vault.
fn backup_dir(app: &AppHandle, root: &Path, config: &VaultConfig) -> PathBuf {
    let base = config
        .backup
        .folder
        .clone()
        .unwrap_or_else(|| device::default_backup_folder(app));
    let name = root
        .file_name()
        .map_or("Vault".into(), |n| n.to_string_lossy().into_owned());
    base.join(name)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalBackup {
    path: String,
    name: String,
    size: u64,
    created: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupLists {
    folder: String,
    local: Vec<LocalBackup>,
    server: Vec<RemoteBackup>,
    vault: Option<String>,
    server_error: Option<String>,
}

/// The backups of this vault, in its folder and on the server.
#[tauri::command]
pub async fn backup_list(app: AppHandle) -> CmdResult<BackupLists> {
    let root = vault_root(&app)?;
    let config = device::load_vault(&app, &root);
    let folder = backup_dir(&app, &root, &config);
    let local = backup::list_folder(&folder)
        .into_iter()
        .map(|(path, size, created)| LocalBackup {
            name: path
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_default(),
            path: path.to_string_lossy().into_owned(),
            size,
            created,
        })
        .collect();
    let (server_list, vault, server_error) = match server(&app) {
        Err(_) => (Vec::new(), None, None),
        Ok(server) => {
            let root = root.clone();
            let found = blocking(move || {
                let vault = device::vault_id(&root).map_err(text)?;
                Ok((server.list_backups(&vault).map_err(text)?, vault))
            })
            .await;
            match found {
                Ok((list, vault)) => (list, Some(vault), None),
                Err(error) => (Vec::new(), None, Some(error)),
            }
        }
    };
    Ok(BackupLists {
        folder: folder.to_string_lossy().into_owned(),
        local,
        server: server_list,
        vault,
        server_error,
    })
}

/// Every vault with backups on the server, for restoring on a new computer.
#[tauri::command]
pub async fn server_vaults(app: AppHandle) -> CmdResult<Vec<RemoteVault>> {
    let server = server(&app)?;
    blocking(move || server.list_vaults().map_err(text)).await
}

/// The backups of any vault on the server (for restoring another vault).
#[tauri::command]
pub async fn server_backups(app: AppHandle, vault: String) -> CmdResult<Vec<RemoteBackup>> {
    let server = server(&app)?;
    blocking(move || server.list_backups(&vault).map_err(text)).await
}

/// A backup on the server, by vault and name.
#[derive(Deserialize)]
pub struct ServerBackup {
    vault: String,
    name: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreFrom {
    file: Option<String>,
    server: Option<ServerBackup>,
}

/// Restores a backup into an empty folder. Without a passphrase it tries this
/// computer's backup key, and answers "needs-passphrase" if that can't open it.
#[tauri::command]
pub async fn backup_restore(
    app: AppHandle,
    from: RestoreFrom,
    target: String,
    passphrase: Option<String>,
) -> CmdResult<Summary> {
    let root = vault_root(&app)?;
    let saved = device::load_vault(&app, &root).backup.key;
    let remote = match &from.server {
        Some(_) => Some(server(&app)?),
        None => None,
    };
    blocking(move || {
        let temp_dir = std::env::temp_dir().join(format!(
            "lifehq-restore-{}",
            lifehq_core::crypto::random_id()
        ));
        let file = match (from.file, from.server, remote) {
            (Some(file), _, _) => PathBuf::from(file),
            (None, Some(pick), Some(server)) => {
                std::fs::create_dir_all(&temp_dir).map_err(text)?;
                let path = temp_dir.join(&pick.name);
                server
                    .download(&pick.vault, &pick.name, &path)
                    .map_err(text)?;
                path
            }
            _ => return Err("choose a backup to restore".into()),
        };
        let open = std::fs::File::open(&file).map_err(text);
        let result = open.and_then(|f| {
            let reader = std::io::BufReader::new(f);
            let unlock = match (&passphrase, &saved) {
                (Some(pass), _) => Unlock::Passphrase(pass),
                (None, Some(key)) => Unlock::Saved(key),
                (None, None) => return Err("needs-passphrase".to_string()),
            };
            backup::restore_backup(reader, unlock, Path::new(&target)).map_err(text)
        });
        let _ = std::fs::remove_dir_all(&temp_dir);
        result
    })
    .await
}

/// Danger zone: deletes every backup of this vault from the server.
#[tauri::command]
pub async fn backup_delete_server(app: AppHandle) -> CmdResult<usize> {
    let server = server(&app)?;
    let root = vault_root(&app)?;
    blocking(move || {
        let vault = device::vault_id(&root).map_err(text)?;
        let list = server.list_backups(&vault).map_err(text)?;
        for backup in &list {
            server.delete(&vault, &backup.name).map_err(text)?;
        }
        Ok(list.len())
    })
    .await
}

/// Checks every ten minutes whether a scheduled backup is due.
pub fn start_scheduler(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(10 * 60)).await;
            if due(&app) && !app.state::<Hub>().backing_up.swap(true, Ordering::SeqCst) {
                let result = make_backup(&app, None).await;
                app.state::<Hub>().backing_up.store(false, Ordering::SeqCst);
                let _ = app.emit("lifehq://backup-done", result.map(|d| d.path));
            }
        }
    });
}

fn due(app: &AppHandle) -> bool {
    let Ok(root) = vault_root(app) else {
        return false;
    };
    let backup = device::load_vault(app, &root).backup;
    let period = match backup.schedule.as_str() {
        "daily" => 24 * 3600,
        "weekly" => 7 * 24 * 3600,
        _ => return false,
    };
    backup.key.is_some() && backup.last.is_none_or(|last| now_secs() >= last + period)
}
