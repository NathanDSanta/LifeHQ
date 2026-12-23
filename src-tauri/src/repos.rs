//! Local clones of Git repositories, kept up to date in the background (see
//! `lifehq_core::repos` for what an update does and never does). Which folder holds them is
//! this computer's business: it is kept in repos.json in the app's config folder.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use lifehq_core::repos::{find_repos, status, update, LocalRepo};
use lifehq_core::worktree::{self, Job};
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::device::{config_dir, load, save};

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub folder: Option<PathBuf>,
    /// Clones you asked to leave alone.
    pub alone: Vec<PathBuf>,
    /// Clones you matched to a repository on GitHub yourself, by its owner/name.
    pub links: BTreeMap<String, PathBuf>,
}

fn read(app: &AppHandle) -> Settings {
    load(&config_dir(app).join("repos.json"))
}

fn write(app: &AppHandle, settings: &Settings) -> Result<(), String> {
    save(&config_dir(app).join("repos.json"), settings).map_err(|e| e.to_string())
}

/// The clones in the chosen folder and those you matched yourself; only these can be named
/// by the commands below.
fn known(settings: &Settings) -> Vec<PathBuf> {
    let mut paths = settings
        .folder
        .as_deref()
        .map(find_repos)
        .unwrap_or_default();
    paths.extend(settings.links.values().cloned());
    paths.sort();
    paths.dedup();
    paths
}

/// A clone goes by the repository you matched it to, whatever its remote is called.
fn matched(settings: &Settings, mut repo: LocalRepo) -> LocalRepo {
    let link = settings.links.iter().find(|(_, path)| **path == repo.path);
    if let Some((name, _)) = link {
        repo.repo = Some(name.clone());
    }
    repo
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
    blocking(move || {
        let settings = read(&app);
        known(&settings)
            .iter()
            .map(|p| matched(&settings, status(p)))
            .collect()
    })
    .await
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
            .map(|p| matched(&settings, update(p)))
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

/// Matches a repository on GitHub with a clone anywhere on this computer, or undoes that.
#[tauri::command]
pub fn repos_link(app: AppHandle, repo: String, path: Option<PathBuf>) -> Result<Settings, String> {
    let mut settings = read(&app);
    settings
        .links
        .retain(|name, _| !name.eq_ignore_ascii_case(&repo));
    if let Some(path) = path {
        if !path.join(".git").exists() {
            return Err("That folder isn't a Git repository".into());
        }
        settings.links.retain(|_, linked| *linked != path);
        settings.links.insert(repo, path);
    }
    write(&app, &settings)?;
    Ok(settings)
}

/// Clones a repository into the chosen folder, the way the clones there connect.
#[tauri::command]
pub async fn repos_clone(app: AppHandle, repo: String) -> Result<(), String> {
    blocking(move || {
        let settings = read(&app);
        let folder = settings
            .folder
            .clone()
            .ok_or("Choose the folder with your repositories first")?;
        let ssh = known(&settings).iter().any(|p| uses_ssh(p));
        worktree::clone(&folder, &repo, ssh)
    })
    .await?
}

fn uses_ssh(clone: &Path) -> bool {
    std::fs::read_to_string(clone.join(".git/config")).is_ok_and(|c| c.contains("git@github.com:"))
}

/// Something you do to one clone: commit, push, switch branches… (`lifehq_core::worktree`).
#[tauri::command]
pub async fn repos_work(
    app: AppHandle,
    path: PathBuf,
    job: Job,
) -> Result<serde_json::Value, String> {
    blocking(move || {
        if !known(&read(&app)).contains(&path) {
            return Err("That repository isn't there any more".to_string());
        }
        worktree::work(&path, job)
    })
    .await?
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| e.to_string())
}
