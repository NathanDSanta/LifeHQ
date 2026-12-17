//! What this computer keeps for sync and backups, in the app's config folder and never
//! in the vault: the pairing key, the server token and the backup key are secrets, and
//! the vault is shared (and backed up).
//!
//! - `device.json`: this computer's id and name, and the server.
//! - `vaults/<id>.json`: sync and backup settings for one vault folder.

use std::fs;
use std::path::{Path, PathBuf};

use lifehq_core::backup::BackupKey;
use lifehq_core::crypto::random_id;
use lifehq_core::server::ServerConfig;
use lifehq_core::sync::discovery::{default_device_name, SYNC_PORT};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct Device {
    pub id: String,
    pub name: String,
    pub server: ServerConfig,
}

impl Default for Device {
    fn default() -> Self {
        Self {
            id: random_id(),
            name: default_device_name(),
            server: ServerConfig::default(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct SyncConfig {
    pub enabled: bool,
    /// The group key, base64. None: not paired yet.
    pub key: Option<String>,
    pub lan: bool,
    pub port: u16,
    /// Addresses to try by hand, e.g. "100.64.0.7:47660" over NetBird.
    pub manual: Vec<String>,
}

impl Default for SyncConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            key: None,
            lan: true,
            port: SYNC_PORT,
            manual: Vec::new(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct BackupConfig {
    pub key: Option<BackupKey>,
    /// Folder for backup files. None: Documents/LifeHQ Backups.
    pub folder: Option<PathBuf>,
    /// "off", "daily" or "weekly".
    pub schedule: String,
    /// How many to keep in the folder and on the server (0: all).
    pub keep: usize,
    pub to_server: bool,
    /// Seconds since 1970 of the last automatic or manual backup.
    pub last: Option<u64>,
}

impl Default for BackupConfig {
    fn default() -> Self {
        Self {
            key: None,
            folder: None,
            schedule: "off".into(),
            keep: 10,
            to_server: false,
            last: None,
        }
    }
}

/// The settings for one vault folder.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct VaultConfig {
    pub sync: SyncConfig,
    pub backup: BackupConfig,
}

pub(crate) fn config_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_config_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
}

pub(crate) fn load<T: DeserializeOwned + Default>(path: &Path) -> T {
    fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

/// Writes through a temporary file, and keeps it readable only by you where possible.
pub(crate) fn save<T: Serialize>(path: &Path, value: &T) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let temp = path.with_extension("json.part");
    fs::write(&temp, serde_json::to_vec_pretty(value)?)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&temp, fs::Permissions::from_mode(0o600))?;
    }
    fs::rename(temp, path)
}

pub fn load_device(app: &AppHandle) -> Device {
    let path = config_dir(app).join("device.json");
    let device: Device = load(&path);
    if !path.exists() {
        let _ = save(&path, &device); // keep the same id from now on
    }
    device
}

pub fn save_device(app: &AppHandle, device: &Device) -> std::io::Result<()> {
    save(&config_dir(app).join("device.json"), device)
}

/// One file per vault folder, named by a hash of its path.
fn vault_file(app: &AppHandle, root: &Path) -> PathBuf {
    let digest = Sha256::digest(root.to_string_lossy().as_bytes());
    let id = data_encoding::HEXLOWER.encode(&digest[..12]);
    config_dir(app).join("vaults").join(format!("{id}.json"))
}

pub fn load_vault(app: &AppHandle, root: &Path) -> VaultConfig {
    load(&vault_file(app, root))
}

pub fn save_vault(app: &AppHandle, root: &Path, config: &VaultConfig) -> std::io::Result<()> {
    save(&vault_file(app, root), config)
}

/// The vault's own id, shared by every device (it lives in the vault and syncs). The
/// server keeps backups under it, so any of your computers finds the same backups.
pub fn vault_id(root: &Path) -> std::io::Result<String> {
    #[derive(Serialize, Deserialize)]
    struct VaultFile {
        id: String,
    }
    let path = root.join(".lifehq/vault.json");
    if let Ok(file) =
        serde_json::from_str::<VaultFile>(&fs::read_to_string(&path).unwrap_or_default())
    {
        if !file.id.is_empty() {
            return Ok(file.id);
        }
    }
    let id = random_id();
    save(&path, &VaultFile { id: id.clone() })?;
    Ok(id)
}

/// Where backups go when no folder was chosen.
pub fn default_backup_folder(app: &AppHandle) -> PathBuf {
    let docs = app.path().document_dir().or_else(|_| app.path().home_dir());
    docs.unwrap_or_else(|_| PathBuf::from("."))
        .join("LifeHQ Backups")
}
