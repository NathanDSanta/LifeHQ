//! Tray icon: LifeHQ keeps running when its window is closed.

use lifehq_core::hub::GpuMode;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, Wry};

use crate::{graphics, windows};

/// The "Hub graphics" menu items, kept so their ticks can follow the setting.
pub struct GpuItems(Vec<(GpuMode, CheckMenuItem<Wry>)>);

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open LifeHQ", true, None::<&str>)?;
    let companion = MenuItem::with_id(app, "companion", "Desktop companion", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

    // One click before a game: switch the hub to Processor or Off from here.
    let current = graphics::current(app).gpu;
    let mut items = Vec::new();
    for mode in GpuMode::ALL {
        let id = format!("gpu:{mode}");
        let item =
            CheckMenuItem::with_id(app, id, mode.label(), true, mode == current, None::<&str>)?;
        items.push((mode, item));
    }
    let refs: Vec<&dyn tauri::menu::IsMenuItem<Wry>> = items
        .iter()
        .map(|(_, item)| item as &dyn tauri::menu::IsMenuItem<Wry>)
        .collect();
    let gpu = Submenu::with_items(app, "Hub graphics", true, &refs)?;
    app.manage(GpuItems(items));

    let menu = Menu::with_items(app, &[&open, &companion, &gpu, &quit])?;
    let mut tray = TrayIconBuilder::with_id("main")
        .menu(&menu)
        .tooltip("LifeHQ");
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.on_menu_event(|app, event| match event.id.as_ref() {
        "open" => windows::show_main(app),
        "companion" => {
            // Opening a window must run off the event loop, or it deadlocks on Windows.
            tauri::async_runtime::spawn(windows::companion_open(app.clone()));
        }
        "quit" => app.exit(0),
        id => {
            if let Some(mode) = id.strip_prefix("gpu:").and_then(|m| m.parse().ok()) {
                graphics::set_gpu(app, mode);
            }
        }
    })
    .build(app)?;
    Ok(())
}

/// Ticks the current GPU mode (a click ticks or unticks only the clicked item).
pub fn show_gpu(app: &AppHandle, current: GpuMode) {
    if let Some(items) = app.try_state::<GpuItems>() {
        for (mode, item) in &items.0 {
            let _ = item.set_checked(*mode == current);
        }
    }
}
