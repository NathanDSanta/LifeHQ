//! Remembers which folder is the vault, in the app's config folder.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Serialize, Deserialize, Default)]
struct Settings {
    vault_path: Option<PathBuf>,
}

fn settings_file(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("settings.json"))
}

pub fn default_vault(app: &AppHandle) -> PathBuf {
    documents_dir(app).join("LifeHQ")
}

fn documents_dir(app: &AppHandle) -> PathBuf {
    let docs = app.path().document_dir().or_else(|_| app.path().home_dir());
    docs.unwrap_or_else(|_| PathBuf::from("."))
}

pub fn load_vault_path(app: &AppHandle) -> PathBuf {
    settings_file(app)
        .and_then(|f| fs::read_to_string(f).ok())
        .and_then(|text| serde_json::from_str::<Settings>(&text).ok())
        .and_then(|s| s.vault_path)
        .unwrap_or_else(|| default_vault(app))
}

pub fn save_vault_path(app: &AppHandle, path: PathBuf) -> std::io::Result<()> {
    let Some(file) = settings_file(app) else {
        return Ok(());
    };
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    let json = serde_json::to_string_pretty(&Settings {
        vault_path: Some(path),
    })?;
    fs::write(file, json)
}

/// Removes every file LifeHQ keeps in its config folder, as on a first start.
pub fn forget_all(app: &AppHandle) -> std::io::Result<()> {
    match app.path().app_config_dir() {
        Ok(dir) if dir.exists() => fs::remove_dir_all(dir),
        _ => Ok(()),
    }
}

/// Refuses to delete folders that are clearly not just a vault, like your home folder.
pub fn check_deletable(app: &AppHandle, root: &Path) -> Result<(), String> {
    if !root.is_dir() {
        return Err("the vault folder does not exist".into());
    }
    let home = app.path().home_dir().ok();
    let protected = [home, Some(documents_dir(app))];
    let is_protected = protected.iter().flatten().any(|p| p == root);
    if is_protected || root.parent().is_none() {
        return Err(format!(
            "{} is not only a vault, so LifeHQ will not delete it",
            root.display()
        ));
    }
    Ok(())
}
