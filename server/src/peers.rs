//! A notice board per sync group. Each device pins a short encrypted note (how to
//! reach it); the others read the board to find it. Notes fade after a few minutes,
//! so devices that went away drop off on their own. Kept in memory only.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::Json;
use base64::Engine;
use serde::Serialize;

use crate::names::valid_id;
use crate::AppState;

const FADE_AFTER: Duration = Duration::from_secs(10 * 60);
const MAX_NOTE: usize = 4096;
const MAX_DEVICES: usize = 64;
const MAX_GROUPS: usize = 10_000;

struct Note {
    blob: Bytes,
    pinned: Instant,
}

#[derive(Default)]
pub struct Board {
    groups: Mutex<HashMap<String, HashMap<String, Note>>>,
}

#[derive(Serialize)]
pub struct PeerNote {
    device: String,
    /// The encrypted note, base64.
    blob: String,
    /// Seconds since it was pinned.
    age: u64,
}

type Failure = (StatusCode, &'static str);

fn check(group: &str, device: Option<&str>) -> Result<(), Failure> {
    if !valid_id(group) || device.is_some_and(|d| !valid_id(d)) {
        return Err((StatusCode::BAD_REQUEST, "bad id"));
    }
    Ok(())
}

pub async fn announce(
    State(state): State<Arc<AppState>>,
    Path((group, device)): Path<(String, String)>,
    blob: Bytes,
) -> Result<StatusCode, Failure> {
    check(&group, Some(&device))?;
    if blob.len() > MAX_NOTE {
        return Err((StatusCode::PAYLOAD_TOO_LARGE, "note too big"));
    }
    let mut groups = state.peers.groups.lock().expect("peer board");
    forget_faded(&mut groups);
    if !groups.contains_key(&group) && groups.len() >= MAX_GROUPS {
        return Err((StatusCode::SERVICE_UNAVAILABLE, "too many groups"));
    }
    let board = groups.entry(group).or_default();
    if !board.contains_key(&device) && board.len() >= MAX_DEVICES {
        return Err((
            StatusCode::SERVICE_UNAVAILABLE,
            "too many devices in this group",
        ));
    }
    board.insert(
        device,
        Note {
            blob,
            pinned: Instant::now(),
        },
    );
    Ok(StatusCode::NO_CONTENT)
}

pub async fn list(
    State(state): State<Arc<AppState>>,
    Path(group): Path<String>,
) -> Result<Json<Vec<PeerNote>>, Failure> {
    check(&group, None)?;
    let mut groups = state.peers.groups.lock().expect("peer board");
    forget_faded(&mut groups);
    let b64 = base64::engine::general_purpose::STANDARD;
    let notes = groups
        .get(&group)
        .map(|board| {
            board
                .iter()
                .map(|(device, note)| PeerNote {
                    device: device.clone(),
                    blob: b64.encode(&note.blob),
                    age: note.pinned.elapsed().as_secs(),
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(Json(notes))
}

fn forget_faded(groups: &mut HashMap<String, HashMap<String, Note>>) {
    for board in groups.values_mut() {
        board.retain(|_, note| note.pinned.elapsed() < FADE_AFTER);
    }
    groups.retain(|_, board| !board.is_empty());
}
