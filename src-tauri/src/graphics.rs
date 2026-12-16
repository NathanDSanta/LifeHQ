//! Hub graphics on this computer: the GPU mode, the quality preset and what to
//! do while a game runs. Saved next to settings.json in the app's config folder,
//! because each computer has its own graphics card (the vault is shared).

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use lifehq_core::hub::relay::{self, Message};
use lifehq_core::hub::{GpuMode, HubGraphics};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::{hub_child, hub_process, tray};

/// Every window listens for this and applies the new settings at once.
pub const EVENT: &str = "lifehq://hub-graphics";

pub struct GraphicsState(pub Mutex<HubGraphics>);

fn settings_file(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("hub-graphics.json"))
}

/// The saved settings, or the defaults (Eco) the first time.
pub fn load(app: &AppHandle) -> HubGraphics {
    settings_file(app)
        .and_then(|f| fs::read_to_string(f).ok())
        .map(|text| HubGraphics::from_json(&text))
        .unwrap_or_default()
}

fn save(app: &AppHandle, graphics: &HubGraphics) -> std::io::Result<()> {
    let Some(file) = settings_file(app) else {
        return Ok(());
    };
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    fs::write(file, serde_json::to_string_pretty(graphics)?)
}

pub fn current(app: &AppHandle) -> HubGraphics {
    app.state::<GraphicsState>()
        .0
        .lock()
        .map(|g| *g)
        .unwrap_or_default()
}

/// Saves new settings, ticks the tray menu and tells every window. The software
/// renderer is chosen when the hub process starts, so switching to or from
/// Processor starts it again.
pub fn apply(app: &AppHandle, next: HubGraphics) -> Result<(), String> {
    let before = std::mem::replace(
        &mut *app
            .state::<GraphicsState>()
            .0
            .lock()
            .map_err(|e| e.to_string())?,
        next,
    );
    save(app, &next).map_err(|e| e.to_string())?;
    tray::show_gpu(app, next.gpu);
    app.emit(EVENT, next).map_err(|e| e.to_string())?;
    if relay::software(before.gpu) != relay::software(next.gpu) {
        if let Some(hub) = hub_process::get(app) {
            hub.restart();
        }
    }
    Ok(())
}

/// The tray's "Hub graphics" menu changes only the GPU mode.
pub fn set_gpu(app: &AppHandle, gpu: GpuMode) {
    let next = HubGraphics {
        gpu,
        ..current(app)
    };
    if let Err(e) = apply(app, next) {
        eprintln!("could not save hub graphics: {e}");
    }
}

#[tauri::command]
pub fn hub_graphics_get(state: State<GraphicsState>) -> Result<HubGraphics, String> {
    state.0.lock().map(|g| *g).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn hub_graphics_set(app: AppHandle, graphics: HubGraphics) -> Result<(), String> {
    // In the hub process, the app saves them (it alone writes the file).
    if let Some(relay) = hub_child::get(&app) {
        relay.send(&Message::Graphics { graphics });
        return Ok(());
    }
    apply(&app, graphics)
}
