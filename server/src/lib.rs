//! LifeHQ's self-hosted helper.
//!
//! It does three small things, and none of them needs to read your notes:
//!
//! - **Backups**: stores the encrypted `.lhqbackup` files the app uploads and gives them back.
//! - **Peers**: devices in a sync group leave a short, encrypted note saying how to reach
//!   them, so the others can connect straight to them.
//! - **Relay**: when two devices cannot reach each other directly, it passes their
//!   (end-to-end encrypted) sync traffic along.
//!
//! Everything the app sends is encrypted with keys the server never gets, and the group
//! and vault ids are random or derived from those keys, so they say nothing either.

mod auth;
mod backups;
pub mod config;
mod names;
mod peers;
mod relay;

use std::sync::Arc;

use axum::routing::{get, put};
use axum::{middleware, Json, Router};
use serde_json::{json, Value};

pub use config::Config;

/// Shared by every request.
pub struct AppState {
    pub config: Config,
    peers: peers::Board,
    relay: relay::Rooms,
}

impl AppState {
    pub fn new(config: Config) -> Arc<Self> {
        Arc::new(Self {
            config,
            peers: peers::Board::default(),
            relay: relay::Rooms::default(),
        })
    }
}

pub const VERSION: &str = env!("CARGO_PKG_VERSION");

/// All routes. `/health` is open; everything under `/v1` needs the token.
pub fn router(state: Arc<AppState>) -> Router {
    let api = Router::new()
        .route("/ping", get(|| async { Json(json!({ "ok": true })) }))
        .route("/backups", get(backups::vaults))
        .route("/backups/{vault}", get(backups::list))
        .route(
            "/backups/{vault}/{name}",
            put(backups::upload)
                .get(backups::download)
                .delete(backups::remove)
                .layer(axum::extract::DefaultBodyLimit::disable()),
        )
        .route("/groups/{group}/peers", get(peers::list))
        .route("/groups/{group}/peers/{device}", put(peers::announce))
        .route("/groups/{group}/relay/{pair}", get(relay::connect))
        .layer(middleware::from_fn_with_state(
            state.clone(),
            auth::require_token,
        ));
    Router::new()
        .route("/health", get(health))
        .nest("/v1", api)
        .with_state(state)
}

async fn health() -> Json<Value> {
    Json(json!({ "ok": true, "name": "lifehq-server", "version": VERSION }))
}
