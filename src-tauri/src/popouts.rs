//! Dashboards in their own windows, to keep one fullscreen on another screen.
//!
//! Each popped-out dashboard remembers, on this computer only (screens differ between
//! computers), its size, position and whether it was fullscreen, and whether it was still
//! open when LifeHQ quit; those come back at the next start.

use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, Window, WindowEvent,
};

const PREFIX: &str = "dashboard-";

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Placement {
    pub open: bool,
    pub fullscreen: bool,
    pub title: String,
    /// Outer position and inner size in physical pixels, when known.
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub width: Option<u32>,
    pub height: Option<u32>,
}

/// Every pop-out's placement, by dashboard id.
#[derive(Default)]
pub struct Popouts {
    placements: Mutex<BTreeMap<String, Placement>>,
    last_save: Mutex<Option<Instant>>,
}

fn file(app: &AppHandle) -> PathBuf {
    app.path()
        .app_config_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("popouts.json")
}

fn label(id: &str) -> String {
    format!("{PREFIX}{id}")
}

/// Dashboard ids are slugs, but the id also goes into a window label and a URL: keep it plain.
fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// Wayland compositors (niri, GNOME, KDE on Wayland) place windows themselves; a window
/// can't move itself to a screen there. The window manager's own rules do it instead.
pub fn can_place_windows() -> bool {
    if !cfg!(target_os = "linux") {
        return true;
    }
    let wayland = std::env::var_os("WAYLAND_DISPLAY").is_some();
    let forced_x11 = std::env::var("GDK_BACKEND").is_ok_and(|b| b.starts_with("x11"));
    !wayland || forced_x11
}

impl Popouts {
    pub fn load(app: &AppHandle) -> Self {
        let placements = fs::read_to_string(file(app))
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        Self {
            placements: Mutex::new(placements),
            last_save: Mutex::new(None),
        }
    }

    fn save(&self, app: &AppHandle) {
        let json = serde_json::to_vec_pretty(&*self.placements.lock().expect("popouts"))
            .unwrap_or_default();
        let path = file(app);
        if let Some(dir) = path.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let _ = fs::write(path, json);
        *self.last_save.lock().expect("popouts") = Some(Instant::now());
    }

    /// Saves at most once a second while a window is being dragged or resized.
    fn save_soon(&self, app: &AppHandle) {
        let recent = self
            .last_save
            .lock()
            .expect("popouts")
            .is_some_and(|t| t.elapsed() < Duration::from_secs(1));
        if !recent {
            self.save(app);
        }
    }

    fn update(&self, id: &str, change: impl FnOnce(&mut Placement)) {
        change(
            self.placements
                .lock()
                .expect("popouts")
                .entry(id.to_string())
                .or_default(),
        );
    }

    fn get(&self, id: &str) -> Placement {
        self.placements
            .lock()
            .expect("popouts")
            .get(id)
            .cloned()
            .unwrap_or_default()
    }
}

/// Opens a dashboard's window, where it was last time; or brings it forward if open.
pub fn open(app: &AppHandle, id: &str, title: &str) -> Result<(), String> {
    if !valid_id(id) {
        return Err(format!("not a dashboard id: {id}"));
    }
    if let Some(window) = app.get_webview_window(&label(id)) {
        window.show().map_err(|e| e.to_string())?;
        return window.set_focus().map_err(|e| e.to_string());
    }
    let popouts = app.state::<Popouts>();
    let placed = popouts.get(id);
    let url = WebviewUrl::App(format!("index.html?view=dashboard&id={id}").into());
    let window = WebviewWindowBuilder::new(app, label(id), url)
        .title(title)
        .inner_size(1280.0, 800.0)
        .min_inner_size(420.0, 300.0)
        .disable_drag_drop_handler()
        .build()
        .map_err(|e| e.to_string())?;
    if let (Some(w), Some(h)) = (placed.width, placed.height) {
        let _ = window.set_size(PhysicalSize::new(w, h));
    }
    if let (Some(x), Some(y), true) = (placed.x, placed.y, can_place_windows()) {
        let _ = window.set_position(PhysicalPosition::new(x, y));
    }
    if placed.fullscreen {
        let _ = window.set_fullscreen(true);
    }
    popouts.update(id, |p| {
        p.open = true;
        p.title = title.to_string();
    });
    popouts.save(app);
    Ok(())
}

/// At start: opens the dashboards that were still popped out when LifeHQ quit.
pub fn restore(app: &AppHandle) {
    let reopen: Vec<(String, String)> = app
        .state::<Popouts>()
        .placements
        .lock()
        .expect("popouts")
        .iter()
        .filter(|(_, p)| p.open)
        .map(|(id, p)| (id.clone(), p.title.clone()))
        .collect();
    for (id, title) in reopen {
        let app = app.clone();
        // Windows are made on the async runtime: making one in setup can deadlock on Windows.
        tauri::async_runtime::spawn(async move {
            let _ = open(&app, &id, &title);
        });
    }
}

/// Follows every pop-out's moves, resizes and closing, for next time.
pub fn track(window: &Window, event: &WindowEvent) {
    let Some(id) = window.label().strip_prefix(PREFIX) else {
        return;
    };
    let app = window.app_handle();
    let popouts = app.state::<Popouts>();
    let fullscreen = window.is_fullscreen().unwrap_or(false);
    match event {
        // Fullscreen moves and resizes are not where the window should go back to.
        WindowEvent::Moved(pos) if !fullscreen => {
            popouts.update(id, |p| (p.x, p.y) = (Some(pos.x), Some(pos.y)));
            popouts.save_soon(app);
        }
        // Fullscreen may come from the window manager's own key too, so it's read here.
        WindowEvent::Resized(size) if size.width > 0 => {
            popouts.update(id, |p| {
                p.fullscreen = fullscreen;
                if !fullscreen {
                    (p.width, p.height) = (Some(size.width), Some(size.height));
                }
            });
            popouts.save_soon(app);
        }
        // Closed by you: don't bring it back next time. (Quitting LifeHQ doesn't ask.)
        WindowEvent::CloseRequested { .. } => {
            popouts.update(id, |p| p.open = false);
            popouts.save(app);
        }
        _ => {}
    }
}

fn dashboard_id(window: &WebviewWindow) -> Result<String, String> {
    window
        .label()
        .strip_prefix(PREFIX)
        .map(str::to_string)
        .ok_or_else(|| "only a dashboard window can do that".into())
}

#[tauri::command]
pub async fn dashboard_window_open(
    app: AppHandle,
    id: String,
    title: String,
) -> Result<(), String> {
    open(&app, &id, &title)
}

/// Closes a dashboard's window, e.g. when that dashboard is deleted.
#[tauri::command]
pub fn dashboard_window_close(app: AppHandle, id: String) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(&label(&id)) {
        window.close().map_err(|e| e.to_string())?;
    }
    let popouts = app.state::<Popouts>();
    popouts.placements.lock().expect("popouts").remove(&id);
    popouts.save(&app);
    Ok(())
}

/// Turns fullscreen on or off (or toggles it) for the dashboard window asking.
#[tauri::command]
pub fn dashboard_window_fullscreen(
    window: WebviewWindow,
    on: Option<bool>,
) -> Result<bool, String> {
    let id = dashboard_id(&window)?;
    let now = on.unwrap_or(!window.is_fullscreen().map_err(|e| e.to_string())?);
    window.set_fullscreen(now).map_err(|e| e.to_string())?;
    let app = window.app_handle();
    let popouts = app.state::<Popouts>();
    popouts.update(&id, |p| p.fullscreen = now);
    popouts.save(app);
    Ok(now)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Screen {
    name: String,
    width: u32,
    height: u32,
    current: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Screens {
    /// False on Wayland: there the window manager decides where windows go.
    can_place: bool,
    fullscreen: bool,
    screens: Vec<Screen>,
}

/// The screens, which one the window is on, and whether LifeHQ can move it.
#[tauri::command]
pub fn dashboard_window_screens(window: WebviewWindow) -> Result<Screens, String> {
    let current = window.current_monitor().ok().flatten();
    let screens = window
        .available_monitors()
        .map_err(|e| e.to_string())?
        .into_iter()
        .enumerate()
        .map(|(i, m)| Screen {
            name: m
                .name()
                .cloned()
                .unwrap_or_else(|| format!("Screen {}", i + 1)),
            width: m.size().width,
            height: m.size().height,
            current: current
                .as_ref()
                .is_some_and(|c| c.position() == m.position()),
        })
        .collect();
    Ok(Screens {
        can_place: can_place_windows(),
        fullscreen: window.is_fullscreen().unwrap_or(false),
        screens,
    })
}

/// Moves the dashboard window to a screen, filling it if it was fullscreen.
#[tauri::command]
pub fn dashboard_window_place(window: WebviewWindow, screen: usize) -> Result<(), String> {
    let id = dashboard_id(&window)?;
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let target = monitors.get(screen).ok_or("that screen is gone")?;
    let was_fullscreen = window.is_fullscreen().unwrap_or(false);
    if was_fullscreen {
        window.set_fullscreen(false).map_err(|e| e.to_string())?;
    }
    // A little inside the screen's corner, so the title bar is never off screen.
    let pos = target.position();
    let (x, y) = (pos.x + 60, pos.y + 60);
    window
        .set_position(PhysicalPosition::new(x, y))
        .map_err(|e| e.to_string())?;
    if was_fullscreen {
        window.set_fullscreen(true).map_err(|e| e.to_string())?;
    }
    let app = window.app_handle();
    let popouts = app.state::<Popouts>();
    popouts.update(&id, |p| (p.x, p.y) = (Some(x), Some(y)));
    popouts.save(app);
    Ok(())
}

/// Brings the main window forward (a pop-out opening a note there).
#[tauri::command]
pub fn main_focus(app: AppHandle) {
    crate::windows::show_main(&app);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_ids_become_windows() {
        assert!(valid_id("kitchen-screen"));
        assert!(valid_id("home"));
        assert!(!valid_id(""));
        assert!(!valid_id("a/b"));
        assert!(!valid_id("x?view=hub"));
        assert!(!valid_id(&"a".repeat(65)));
    }

    #[test]
    fn old_placement_files_still_load() {
        let placed: BTreeMap<String, Placement> =
            serde_json::from_str(r#"{"home":{"open":true}}"#).unwrap();
        assert!(placed["home"].open && !placed["home"].fullscreen && placed["home"].x.is_none());
    }
}
