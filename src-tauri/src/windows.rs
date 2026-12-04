//! Extra windows: the 3D hub, the desktop companion and the YouTube Music player.

use tauri::{
    AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window,
    WindowEvent,
};

const COMPANION: &str = "companion";
const HUB: &str = "hub";
const YOUTUBE: &str = "youtube";
const YOUTUBE_URL: &str = "https://music.youtube.com";
const YOUTUBE_BRIDGE: &str = include_str!("scripts/youtube_bridge.js");

/// Closing the main window hides it, so reminders and the companion keep running.
pub fn hide_main_on_close(window: &Window, event: &WindowEvent) {
    if let WindowEvent::CloseRequested { api, .. } = event {
        if window.label() == "main" {
            api.prevent_close();
            let _ = window.hide();
        }
    }
}

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// The 3D hub in its own window, so it can sit on another screen next to the app.
#[tauri::command]
pub async fn hub_open(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(HUB) {
        window.show().map_err(|e| e.to_string())?;
        return window.set_focus().map_err(|e| e.to_string());
    }
    let url = WebviewUrl::App("index.html?view=hub".into());
    WebviewWindowBuilder::new(&app, HUB, url)
        .title("LifeHQ hub")
        .inner_size(1280.0, 800.0)
        .min_inner_size(640.0, 420.0)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// A transparent, always-on-top window showing your whole room as a little diorama,
/// with the character and pets living in it.
/// Commands that create windows must be async: a sync one deadlocks on Windows.
#[tauri::command]
pub async fn companion_open(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(COMPANION) {
        return window.show().map_err(|e| e.to_string());
    }
    let url = WebviewUrl::App("index.html?view=companion".into());
    let window = WebviewWindowBuilder::new(&app, COMPANION, url)
        .title("LifeHQ companion")
        .inner_size(520.0, 460.0)
        .transparent(true)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .resizable(false)
        .build()
        .map_err(|e| e.to_string())?;
    move_to_bottom_right(&window);
    Ok(())
}

#[tauri::command]
pub fn companion_close(app: AppHandle) -> Result<(), String> {
    match app.get_webview_window(COMPANION) {
        Some(window) => window.close().map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

fn move_to_bottom_right(window: &WebviewWindow) {
    let (Ok(Some(monitor)), Ok(size)) = (window.current_monitor(), window.outer_size()) else {
        return;
    };
    // The work area leaves out the taskbar or panel, so the companion never sits on it.
    let area = monitor.work_area();
    let margin = 48;
    let x = area.position.x + area.size.width.saturating_sub(size.width + margin) as i32;
    let y = area.position.y + area.size.height.saturating_sub(size.height + margin) as i32;
    let _ = window.set_position(PhysicalPosition::new(x, y));
}

/// Opens music.youtube.com in its own window. You sign in there once with your own
/// Google account, so YouTube Premium (no ads, background play) works as usual.
#[tauri::command]
pub async fn youtube_open(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(YOUTUBE) {
        window.show().map_err(|e| e.to_string())?;
        return window.set_focus().map_err(|e| e.to_string());
    }
    let url = YOUTUBE_URL
        .parse()
        .map_err(|e: url::ParseError| e.to_string())?;
    let mut builder = WebviewWindowBuilder::new(&app, YOUTUBE, WebviewUrl::External(url))
        .title("YouTube Music · LifeHQ")
        .inner_size(1100.0, 760.0)
        .initialization_script(YOUTUBE_BRIDGE);
    if let Some(agent) = browser_user_agent() {
        builder = builder.user_agent(agent);
    }
    builder.build().map(|_| ()).map_err(|e| e.to_string())
}

/// Google refuses sign-in from unknown embedded browsers, so on Linux (WebKitGTK)
/// we introduce ourselves as Safari, which uses the same engine.
fn browser_user_agent() -> Option<&'static str> {
    if cfg!(target_os = "linux") {
        Some("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15")
    } else {
        None
    }
}

/// Play, pause or skip in the YouTube Music window.
#[tauri::command]
pub fn youtube_control(app: AppHandle, action: String) -> Result<(), String> {
    let window = app
        .get_webview_window(YOUTUBE)
        .ok_or("YouTube Music is not open")?;
    let js = match action.as_str() {
        "toggle" | "play" | "pause" | "next" | "previous" => {
            format!("window.__lifehqControl && window.__lifehqControl('{action}')")
        }
        _ => return Err(format!("unknown action: {action}")),
    };
    window.eval(&js).map_err(|e| e.to_string())
}
