//! Encrypted backups, one folder per vault: `/data/backups/<vault>/<name>.lhqbackup`.
//! The server only stores bytes; it cannot open them.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::UNIX_EPOCH;

use axum::body::Body;
use axum::extract::{Path, State};
use axum::http::{header, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use futures_util::StreamExt;
use serde::Serialize;
use tokio::fs;
use tokio::io::AsyncWriteExt;
use tokio_util::io::ReaderStream;

use crate::names::{valid_backup_name, valid_id};
use crate::AppState;

#[derive(Serialize)]
pub struct BackupInfo {
    name: String,
    size: u64,
    /// Seconds since 1970, when the server received it.
    created: u64,
}

#[derive(Serialize)]
pub struct VaultInfo {
    vault: String,
    count: usize,
    /// Seconds since 1970 of the newest backup.
    latest: u64,
    bytes: u64,
}

type Failure = (StatusCode, &'static str);

fn vault_dir(state: &AppState, vault: &str) -> Result<PathBuf, Failure> {
    if !valid_id(vault) {
        return Err((StatusCode::BAD_REQUEST, "bad vault id"));
    }
    Ok(state.config.backups_dir().join(vault))
}

fn backup_path(state: &AppState, vault: &str, name: &str) -> Result<PathBuf, Failure> {
    if !valid_backup_name(name) {
        return Err((StatusCode::BAD_REQUEST, "bad backup name"));
    }
    Ok(vault_dir(state, vault)?.join(name))
}

/// Newest first.
pub async fn list(
    State(state): State<Arc<AppState>>,
    Path(vault): Path<String>,
) -> Result<Json<Vec<BackupInfo>>, Failure> {
    Ok(Json(read_list(&vault_dir(&state, &vault)?).await))
}

/// Every vault with backups here, so a new computer can find its own (newest first).
pub async fn vaults(State(state): State<Arc<AppState>>) -> Json<Vec<VaultInfo>> {
    let mut out = Vec::new();
    if let Ok(mut entries) = fs::read_dir(state.config.backups_dir()).await {
        while let Ok(Some(entry)) = entries.next_entry().await {
            let vault = entry.file_name().to_string_lossy().into_owned();
            if !valid_id(&vault) {
                continue;
            }
            let list = read_list(&entry.path()).await;
            if list.is_empty() {
                continue;
            }
            out.push(VaultInfo {
                count: list.len(),
                latest: list[0].created,
                bytes: list.iter().map(|b| b.size).sum(),
                vault,
            });
        }
    }
    out.sort_by_key(|v| std::cmp::Reverse(v.latest));
    Json(out)
}

async fn read_list(dir: &std::path::Path) -> Vec<BackupInfo> {
    let mut out = Vec::new();
    let Ok(mut entries) = fs::read_dir(dir).await else {
        return out;
    };
    while let Ok(Some(entry)) = entries.next_entry().await {
        let name = entry.file_name().to_string_lossy().into_owned();
        let Ok(meta) = entry.metadata().await else {
            continue;
        };
        if !meta.is_file() || !valid_backup_name(&name) {
            continue;
        }
        let created = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map_or(0, |d| d.as_secs());
        out.push(BackupInfo {
            name,
            size: meta.len(),
            created,
        });
    }
    out.sort_by(|a, b| b.created.cmp(&a.created).then(b.name.cmp(&a.name)));
    out
}

/// Streams the upload to a temporary file and renames it into place when complete,
/// so a dropped connection never leaves half a backup behind.
pub async fn upload(
    State(state): State<Arc<AppState>>,
    Path((vault, name)): Path<(String, String)>,
    body: Body,
) -> Result<StatusCode, Failure> {
    let target = backup_path(&state, &vault, &name)?;
    let dir = target.parent().expect("backup has a folder").to_path_buf();
    fs::create_dir_all(&dir).await.map_err(internal)?;
    let temp = dir.join(format!(".{name}.part"));
    let result = write_limited(&temp, body, state.config.max_backup_bytes).await;
    if let Err(failure) = result {
        let _ = fs::remove_file(&temp).await;
        return Err(failure);
    }
    fs::rename(&temp, &target).await.map_err(internal)?;
    prune(&dir, state.config.keep_backups).await;
    tracing::info!(vault, name, "backup stored");
    Ok(StatusCode::CREATED)
}

async fn write_limited(path: &std::path::Path, body: Body, limit: u64) -> Result<(), Failure> {
    let mut file = fs::File::create(path).await.map_err(internal)?;
    let mut stream = body.into_data_stream();
    let mut written: u64 = 0;
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|_| (StatusCode::BAD_REQUEST, "upload interrupted"))?;
        written += chunk.len() as u64;
        if written > limit {
            return Err((
                StatusCode::PAYLOAD_TOO_LARGE,
                "backup is bigger than LIFEHQ_MAX_BACKUP_MB",
            ));
        }
        file.write_all(&chunk).await.map_err(internal)?;
    }
    file.sync_all().await.map_err(internal)?;
    Ok(())
}

/// Keeps only the newest `keep` backups of a vault (0 keeps them all).
async fn prune(dir: &std::path::Path, keep: usize) {
    if keep == 0 {
        return;
    }
    for old in read_list(dir).await.into_iter().skip(keep) {
        let _ = fs::remove_file(dir.join(old.name)).await;
    }
}

pub async fn download(
    State(state): State<Arc<AppState>>,
    Path((vault, name)): Path<(String, String)>,
) -> Result<Response, Failure> {
    let path = backup_path(&state, &vault, &name)?;
    let file = fs::File::open(&path)
        .await
        .map_err(|_| (StatusCode::NOT_FOUND, "no such backup"))?;
    let size = file.metadata().await.map_err(internal)?.len();
    let body = Body::from_stream(ReaderStream::new(file));
    Ok((
        [
            (header::CONTENT_TYPE, "application/octet-stream".to_string()),
            (header::CONTENT_LENGTH, size.to_string()),
        ],
        body,
    )
        .into_response())
}

pub async fn remove(
    State(state): State<Arc<AppState>>,
    Path((vault, name)): Path<(String, String)>,
) -> Result<StatusCode, Failure> {
    let path = backup_path(&state, &vault, &name)?;
    match fs::remove_file(&path).await {
        Ok(()) => Ok(StatusCode::NO_CONTENT),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            Err((StatusCode::NOT_FOUND, "no such backup"))
        }
        Err(e) => Err(internal(e)),
    }
}

fn internal(error: std::io::Error) -> Failure {
    tracing::error!(%error, "storage error");
    (StatusCode::INTERNAL_SERVER_ERROR, "storage error")
}
