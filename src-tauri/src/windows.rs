//! Extra windows: the YouTube Music player.

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, Window, WindowEvent};

const YOUTUBE: &str = "youtube";
const YOUTUBE_URL: &str = "https://music.youtube.com";
const YOUTUBE_BRIDGE: &str = include_str!("scripts/youtube_bridge.js");

/// Closing the main window hides it, so LifeHQ keeps running in the tray.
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
