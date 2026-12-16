//! Address search for place notes (see lifehq_core::geocode for the usage rules it keeps).

use std::sync::OnceLock;

use lifehq_core::geocode::{Geocoder, Hit};

fn geocoder() -> &'static Geocoder {
    static GEOCODER: OnceLock<Geocoder> = OnceLock::new();
    GEOCODER.get_or_init(|| {
        Geocoder::public(&format!(
            "LifeHQ/{} (+https://github.com/NathanDSanta/LifeHQ)",
            env!("CARGO_PKG_VERSION")
        ))
    })
}

/// Waiting on the network (and the one-a-second throttle) happens off the main thread.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> lifehq_core::Result<T> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn geocode_search(query: String, language: String) -> Result<Vec<Hit>, String> {
    blocking(move || geocoder().search(&query, &language)).await
}

#[tauri::command]
pub async fn geocode_reverse(lat: f64, lng: f64, language: String) -> Result<Option<Hit>, String> {
    blocking(move || geocoder().reverse(lat, lng, &language)).await
}
