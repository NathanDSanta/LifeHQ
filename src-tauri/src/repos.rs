//! Local clones of Git repositories, kept up to date in the background (see
//! `lifehq_core::repos` for what an update does and never does). Which folder holds them is
//! this computer's business: it is kept in repos.json in the app's config folder.

use std::path::PathBuf;

use lifehq_core::repos::{find_repos, status, update, LocalRepo};
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::device::{config_dir, load, save};

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub folder: Option<PathBuf>,
    /// Clones you asked to leave alone.
    pub alone: Vec<PathBuf>,
}

fn read(app: &AppHandle) -> Settings {
    load(&config_dir(app).join("repos.json"))
}

fn write(app: &AppHandle, settings: &Settings) -> Result<(), String> {
    save(&config_dir(app).join("repos.json"), settings).map_err(|e| e.to_string())
}

/// The clones in the chosen folder; only these can be named by the commands below.
fn known(settings: &Settings) -> Vec<PathBuf> {
    settings
        .folder
        .as_deref()
        .map(find_repos)
        .unwrap_or_default()
}

#[tauri::command]
pub fn repos_settings(app: AppHandle) -> Settings {
    read(&app)
}

#[tauri::command]
pub fn repos_set_folder(app: AppHandle, folder: Option<PathBuf>) -> Result<Settings, String> {
    if folder.as_ref().is_some_and(|f| !f.is_dir()) {
        return Err("That folder isn't there".into());
    }
    let settings = Settings {
        folder,
        ..read(&app)
    };
    write(&app, &settings)?;
    Ok(settings)
}

#[tauri::command]
pub fn repos_leave_alone(app: AppHandle, path: PathBuf, alone: bool) -> Result<Settings, String> {
    let mut settings = read(&app);
    settings.alone.retain(|p| p != &path);
    if alone {
        settings.alone.push(path);
    }
    write(&app, &settings)?;
    Ok(settings)
}

/// How every clone stands, without asking the network.
#[tauri::command]
pub async fn repos_list(app: AppHandle) -> Result<Vec<LocalRepo>, String> {
    blocking(move || known(&read(&app)).iter().map(|p| status(p)).collect()).await
}

/// Updates one clone, or all of them but those left alone.
#[tauri::command]
pub async fn repos_update(app: AppHandle, path: Option<PathBuf>) -> Result<Vec<LocalRepo>, String> {
    blocking(move || {
        let settings = read(&app);
        known(&settings)
            .iter()
            .filter(|p| match &path {
                Some(one) => *p == one,
                None => !settings.alone.contains(p),
            })
            .map(|p| update(p))
            .collect()
    })
    .await
}

#[tauri::command]
pub fn repos_reveal(app: AppHandle, path: PathBuf) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    if !known(&read(&app)).contains(&path) {
        return Err("That repository isn't there any more".into());
    }
    app.opener()
        .open_path(path.to_string_lossy(), None::<&str>)
        .map_err(|e| e.to_string())
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| e.to_string())
}
