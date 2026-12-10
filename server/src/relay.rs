//! A meeting point for two devices that cannot reach each other directly.
//!
//! Both open a WebSocket to the same `/v1/groups/<group>/relay/<pair>`. The first one
//! waits; when the second arrives, the server passes every message from one to the
//! other until either leaves. The messages are encrypted end to end by the devices.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::Response;
use futures_util::{SinkExt, StreamExt};
use tokio::sync::oneshot;

use crate::names::valid_id;
use crate::AppState;

/// How long the first device waits for the second.
const WAIT: Duration = Duration::from_secs(90);
/// Biggest single message (the app splits files into smaller pieces).
const MAX_MESSAGE: usize = 32 * 1024 * 1024;

type Waiting = oneshot::Sender<WebSocket>;

#[derive(Default)]
pub struct Rooms {
    waiting: Mutex<HashMap<String, (u64, Waiting)>>,
    next: Mutex<u64>,
}

impl Rooms {
    fn ticket(&self) -> u64 {
        let mut next = self.next.lock().expect("relay counter");
        *next += 1;
        *next
    }
}

pub async fn connect(
    State(state): State<Arc<AppState>>,
    Path((group, pair)): Path<(String, String)>,
    upgrade: WebSocketUpgrade,
) -> Result<Response, (StatusCode, &'static str)> {
    if !valid_id(&group) || !valid_id(&pair) {
        return Err((StatusCode::BAD_REQUEST, "bad id"));
    }
    let room = format!("{group}/{pair}");
    Ok(upgrade
        .max_message_size(MAX_MESSAGE)
        .on_upgrade(move |socket| meet(state, room, socket)))
}

async fn meet(state: Arc<AppState>, room: String, mut socket: WebSocket) {
    loop {
        let (tx, rx) = oneshot::channel();
        let ticket = state.relay.ticket();
        // Look for a partner and, if there is none, wait in the room, under one lock:
        // two devices arriving at the same moment must not both think they came first.
        let partner = {
            let mut rooms = state.relay.waiting.lock().expect("relay rooms");
            match rooms.remove(&room) {
                Some((_, waiting)) => Some(waiting),
                None => {
                    rooms.insert(room.clone(), (ticket, tx));
                    None
                }
            }
        };
        match partner {
            // Hand our socket to the device that was waiting; its task does the passing.
            Some(waiting) => match waiting.send(socket) {
                Ok(()) => return,
                // It gave up just now: try again, so we wait in its place.
                Err(returned) => socket = returned,
            },
            None => return wait(state, room, ticket, socket, rx).await,
        }
    }
}

async fn wait(
    state: Arc<AppState>,
    room: String,
    ticket: u64,
    socket: WebSocket,
    partner: oneshot::Receiver<WebSocket>,
) {
    match tokio::time::timeout(WAIT, partner).await {
        Ok(Ok(partner)) => {
            tracing::debug!(room, "relay pair met");
            bridge(socket, partner).await;
        }
        _ => {
            // Nobody came. Leave the room, unless a newer wait already took it.
            let mut rooms = state.relay.waiting.lock().expect("relay rooms");
            if rooms.get(&room).is_some_and(|(t, _)| *t == ticket) {
                rooms.remove(&room);
            }
        }
    }
}

/// Passes messages both ways until one side closes.
async fn bridge(a: WebSocket, b: WebSocket) {
    let (mut a_tx, mut a_rx) = a.split();
    let (mut b_tx, mut b_rx) = b.split();
    let a_to_b = async {
        while let Some(Ok(message)) = a_rx.next().await {
            if !forward(&mut b_tx, message).await {
                break;
            }
        }
        let _ = b_tx.close().await;
    };
    let b_to_a = async {
        while let Some(Ok(message)) = b_rx.next().await {
            if !forward(&mut a_tx, message).await {
                break;
            }
        }
        let _ = a_tx.close().await;
    };
    tokio::select! {
        _ = a_to_b => {},
        _ = b_to_a => {},
    }
}

/// Sends data on; false once the conversation is over.
async fn forward<S>(to: &mut S, message: Message) -> bool
where
    S: SinkExt<Message> + Unpin,
{
    match message {
        Message::Binary(_) | Message::Text(_) => to.send(message).await.is_ok(),
        Message::Close(_) => false,
        // Pings are answered by the WebSocket layer itself.
        Message::Ping(_) | Message::Pong(_) => true,
    }
}
