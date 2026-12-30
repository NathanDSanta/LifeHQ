//! GitHub sign-in (device flow, as your own GitHub App) and the API calls projects use.
//! The client ID can sit in the vault's settings; the sign-in itself is this computer's,
//! in github.json in the app's config folder (readable only by you).

use std::sync::{Arc, Mutex};

use lifehq_core::github::{
    poll_sign_in, refresh, start_sign_in, Branch, Commit, DeviceCode, Endpoints, GitHub, Picture,
    Poll, Pull, Release, Repo, Tokens,
};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

use crate::device::{config_dir, load, save};

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default)]
struct Saved {
    client_id: String,
    tokens: Tokens,
    login: String,
    /// This computer moves project tasks when pull requests change.
    moves: bool,
    /// A random id for this computer, so the synced vault knows which one moves tasks.
    computer: String,
}

#[derive(Default)]
pub struct GitHubState {
    client: Mutex<Option<(String, Arc<GitHub>)>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    signed_in: bool,
    login: String,
    moves: bool,
    computer: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Polled {
    done: bool,
    interval: u64,
}

fn path(app: &AppHandle) -> std::path::PathBuf {
    config_dir(app).join("github.json")
}

fn read(app: &AppHandle) -> Saved {
    let mut saved: Saved = load(&path(app));
    if saved.computer.is_empty() {
        saved.computer = random_id();
        // Best effort: an id that can't be saved is made again next time, nothing more.
        let _ = write(app, &saved);
    }
    saved
}

/// 16 hex digits from the standard library's randomly seeded hasher.
fn random_id() -> String {
    use std::hash::{BuildHasher, Hasher};
    let mut hasher = std::collections::hash_map::RandomState::new().build_hasher();
    hasher.write_u128(
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or_default(),
    );
    format!("{:016x}", hasher.finish())
}

fn write(app: &AppHandle, saved: &Saved) -> Result<(), String> {
    save(&path(app), saved).map_err(|e| e.to_string())
}

fn status(saved: &Saved) -> Status {
    Status {
        signed_in: !saved.tokens.access.is_empty(),
        login: saved.login.clone(),
        moves: saved.moves,
        computer: saved.computer.clone(),
    }
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| e.to_string())?
}

/// The API client, refreshing the sign-in first when it has (nearly) run out.
fn client(app: &AppHandle, state: &GitHubState) -> Result<Arc<GitHub>, String> {
    let mut saved = read(app);
    if saved.tokens.access.is_empty() {
        return Err("GitHub isn't connected: sign in in Settings → GitHub".into());
    }
    if saved.tokens.stale() {
        if saved.tokens.refresh.is_empty() {
            return Err("GitHub signed LifeHQ out: sign in again in Settings → GitHub".into());
        }
        saved.tokens = refresh(
            &Endpoints::default(),
            &saved.client_id,
            &saved.tokens.refresh,
        )
        .map_err(|e| e.to_string())?;
        write(app, &saved)?;
    }
    let mut cached = state.client.lock().expect("github client");
    if let Some((token, github)) = cached.as_ref() {
        if *token == saved.tokens.access {
            return Ok(github.clone());
        }
    }
    let github = Arc::new(GitHub::new(Endpoints::default(), &saved.tokens.access));
    *cached = Some((saved.tokens.access.clone(), github.clone()));
    Ok(github)
}

#[tauri::command]
pub fn github_status(app: AppHandle) -> Status {
    status(&read(&app))
}

/// Step 1 of signing in: GitHub's one-time code, for github.com/login/device.
#[tauri::command]
pub async fn github_sign_in_start(app: AppHandle, client_id: String) -> Result<DeviceCode, String> {
    let mut saved = read(&app);
    saved.client_id = client_id.trim().to_string();
    write(&app, &saved)?;
    let id = saved.client_id.clone();
    blocking(move || start_sign_in(&Endpoints::default(), &id).map_err(|e| e.to_string())).await
}

/// Step 2: asks GitHub whether the code was typed in; saves the sign-in when it was.
#[tauri::command]
pub async fn github_sign_in_poll(
    app: AppHandle,
    state: State<'_, GitHubState>,
    device_code: String,
    interval: u64,
) -> Result<Polled, String> {
    let mut saved = read(&app);
    let id = saved.client_id.clone();
    let poll = blocking(move || {
        poll_sign_in(&Endpoints::default(), &id, &device_code, interval).map_err(|e| e.to_string())
    })
    .await?;
    match poll {
        Poll::Waiting(interval) => Ok(Polled {
            done: false,
            interval,
        }),
        Poll::Done(tokens) => {
            let github = GitHub::new(Endpoints::default(), &tokens.access);
            let user = blocking(move || github.user().map_err(|e| e.to_string())).await?;
            saved.tokens = tokens;
            saved.login = user.login;
            saved.moves = true;
            *state.client.lock().expect("github client") = None;
            write(&app, &saved)?;
            Ok(Polled {
                done: true,
                interval,
            })
        }
    }
}

/// Forgets the sign-in on this computer. (Revoke it fully in GitHub's settings.)
#[tauri::command]
pub fn github_sign_out(app: AppHandle, state: State<GitHubState>) -> Result<Status, String> {
    let mut saved = read(&app);
    saved.tokens = Tokens::default();
    saved.login.clear();
    saved.moves = false;
    *state.client.lock().expect("github client") = None;
    write(&app, &saved)?;
    Ok(status(&saved))
}

#[tauri::command]
pub fn github_set_moves(app: AppHandle, on: bool) -> Result<Status, String> {
    let mut saved = read(&app);
    saved.moves = on;
    write(&app, &saved)?;
    Ok(status(&saved))
}

macro_rules! api {
    ($app:expr, $state:expr, |$github:ident| $body:expr) => {{
        let $github = client(&$app, &$state)?;
        blocking(move || $body.map_err(|e| e.to_string())).await
    }};
}

#[tauri::command]
pub async fn github_repos(
    app: AppHandle,
    state: State<'_, GitHubState>,
) -> Result<Vec<Repo>, String> {
    api!(app, state, |github| github.repos())
}

#[tauri::command]
pub async fn github_pulls(
    app: AppHandle,
    state: State<'_, GitHubState>,
    repo: String,
) -> Result<Vec<Pull>, String> {
    api!(app, state, |github| github.pulls(&repo))
}

#[tauri::command]
pub async fn github_pull_commits(
    app: AppHandle,
    state: State<'_, GitHubState>,
    repo: String,
    number: u64,
) -> Result<Vec<Commit>, String> {
    api!(app, state, |github| github.pull_commits(&repo, number))
}

#[tauri::command]
pub async fn github_branches(
    app: AppHandle,
    state: State<'_, GitHubState>,
    repo: String,
) -> Result<Vec<Branch>, String> {
    api!(app, state, |github| github.branches(&repo))
}

#[tauri::command]
pub async fn github_commits(
    app: AppHandle,
    state: State<'_, GitHubState>,
    repo: String,
    branch: String,
    since: String,
) -> Result<Vec<Commit>, String> {
    api!(app, state, |github| github.commits(&repo, &branch, &since))
}

#[tauri::command]
pub async fn github_release(
    app: AppHandle,
    state: State<'_, GitHubState>,
    repo: String,
) -> Result<Option<Release>, String> {
    api!(app, state, |github| github.latest_release(&repo))
}

#[tauri::command]
pub async fn github_pull_pictures(
    app: AppHandle,
    state: State<'_, GitHubState>,
    repo: String,
    number: u64,
) -> Result<Vec<Picture>, String> {
    api!(app, state, |github| github.pull_pictures(&repo, number))
}

/// A repository's README, as GitHub draws it.
#[tauri::command]
pub async fn github_readme(
    app: AppHandle,
    state: State<'_, GitHubState>,
    repo: String,
) -> Result<String, String> {
    api!(app, state, |github| github.readme(&repo))
}

/// Everything else the GitHub page reads or changes (see `lifehq_core::github`).
#[tauri::command]
pub async fn github_call(
    app: AppHandle,
    state: State<'_, GitHubState>,
    method: String,
    path: String,
    body: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    api!(app, state, |github| github.call(&method, &path, body))
}
