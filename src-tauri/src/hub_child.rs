//! The hub process (`lifehq --hub`): the 3D hub and the desktop companion,
//! started by the app. It talks to the app over stdin and stdout (see
//! `lifehq_core::hub::relay`) and quits when its last window closes or the
//! app goes away.

use std::io::{BufRead, Stdout, Write};
use std::sync::{Mutex, MutexGuard};
use std::thread;

use lifehq_core::hub::relay::{self, Echoes, HubWindow, Message};
use lifehq_core::hub::{GpuMode, HubGraphics};
use lifehq_core::Vault;
use tauri::{
    AppHandle, Emitter, Listener, Manager, Runtime, WebviewWindowBuilder, Window, WindowEvent, Wry,
};

use crate::{commands, games, graphics, settings, windows, AppState};

/// True when this copy of LifeHQ was started as the hub process.
pub fn wanted() -> bool {
    std::env::args().skip(1).any(|arg| arg == relay::HUB_FLAG)
}

/// The hub process's line to the app.
pub struct Relay {
    out: Mutex<Stdout>,
    echoes: Mutex<Echoes>,
    /// The GPU mode this process started with; its windows all use it.
    gpu: GpuMode,
}

impl Relay {
    pub fn send(&self, message: &Message) {
        let mut out = lock(&self.out);
        let _ = out.write_all(relay::encode(message).as_bytes());
        let _ = out.flush();
    }
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|e| e.into_inner())
}

/// Inside the hub process, its line to the app; None in the app itself.
pub fn get(app: &AppHandle) -> Option<tauri::State<'_, Relay>> {
    app.try_state::<Relay>()
}

pub fn run(mut context: tauri::Context<Wry>) {
    // The main window belongs to the app process.
    context.config_mut().app.windows.clear();
    let commands = commands();
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle();
            app.manage(AppState {
                vault: Mutex::new(Vault::new(settings::load_vault_path(handle))),
            });
            let current = graphics::load(handle);
            app.manage(graphics::GraphicsState(Mutex::new(current)));
            app.manage(Relay {
                out: Mutex::new(std::io::stdout()),
                echoes: Mutex::default(),
                gpu: current.gpu,
            });
            relay_events(handle);
            games::watch(handle);
            let reader = handle.clone();
            thread::spawn(move || read(&reader));
            Ok(())
        })
        .on_window_event(report_closed)
        .invoke_handler(move |invoke| {
            let name = invoke.message.command().to_owned();
            if name.starts_with("vault_") {
                follow_vault(invoke.message.webview_ref().app_handle());
            }
            let known = commands(invoke);
            if !known {
                eprintln!("the hub process has no command {name}");
            }
            known
        })
        .run(context)
        .expect("error while running the LifeHQ hub");
}

/// The commands the hub's windows use. They share the app's notes and settings
/// code, so every vault command that code calls must be here too; `npm run
/// check:bundle` fails when one is missing.
fn commands() -> impl Fn(tauri::ipc::Invoke<Wry>) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        commands::vault_root,
        commands::vault_list,
        commands::vault_read,
        commands::vault_write,
        commands::vault_remove,
        commands::vault_exists,
        commands::vault_rename,
        commands::vault_mkdir,
        commands::vault_reveal,
        commands::vault_read_bytes,
        commands::vault_write_bytes,
        windows::hub_open,
        windows::companion_open,
        windows::companion_close,
        windows::youtube_open,
        graphics::hub_graphics_get,
        graphics::hub_graphics_set,
        games::hub_game_get,
    ]
}

/// The app can switch to another vault folder at any time; the hub follows.
fn follow_vault(app: &AppHandle) {
    let path = settings::load_vault_path(app);
    let state = app.state::<AppState>();
    let mut vault = lock(&state.vault);
    if vault.root() != path {
        *vault = Vault::new(path);
    }
}

/// Messages from the app, one per line, until it goes away.
fn read(app: &AppHandle) {
    for line in std::io::stdin().lock().lines() {
        let Ok(line) = line else { break };
        if let Some(message) = relay::decode(&line) {
            handle(app, message);
        }
    }
    app.exit(0);
}

fn handle(app: &AppHandle, message: Message) {
    match message {
        Message::Event { name, payload } if relay::TO_HUB.contains(&name.as_str()) => {
            if name == graphics::EVENT {
                let next = HubGraphics::from_json(&payload);
                *lock(&app.state::<graphics::GraphicsState>().0) = next;
            }
            if let Some(relay) = get(app) {
                lock(&relay.echoes).arrived(&name, &payload);
            }
            let _ = app.emit_str(&name, payload);
        }
        Message::Open { window } => {
            let app = app.clone();
            // Windows are built off this thread, like the app's own commands do.
            tauri::async_runtime::spawn(async move {
                let opened = match window {
                    HubWindow::Hub => windows::show_hub(&app),
                    HubWindow::Companion => windows::show_companion(&app),
                    HubWindow::Youtube => Ok(()),
                };
                if let Err(e) = opened {
                    eprintln!("could not open the {window:?} window: {e}");
                }
            });
        }
        Message::Close { window } => {
            let label = windows::label(window);
            if let Some(window) = app.get_webview_window(label) {
                let _ = window.close();
            }
        }
        Message::Quit => app.exit(0),
        _ => {}
    }
}

/// Passes the window events the app needs on to it.
fn relay_events(app: &AppHandle) {
    for name in relay::TO_APP {
        let handle = app.clone();
        app.listen_any(name, move |event| {
            let Some(relay) = get(&handle) else { return };
            if lock(&relay.echoes).is_echo(name, event.payload()) {
                return;
            }
            relay.send(&Message::Event {
                name: name.to_owned(),
                payload: event.payload().to_owned(),
            });
        });
    }
}

/// Tells the app which hub windows are open, leaving out one that is closing.
pub fn report_windows(app: &AppHandle, closing: Option<&str>) {
    let Some(relay) = get(app) else { return };
    let open = |window| {
        let label = windows::label(window);
        closing != Some(label) && app.get_webview_window(label).is_some()
    };
    relay.send(&Message::Windows {
        hub: open(HubWindow::Hub),
        companion: open(HubWindow::Companion),
    });
}

fn report_closed(window: &Window, event: &WindowEvent) {
    if let WindowEvent::Destroyed = event {
        report_windows(window.app_handle(), Some(window.label()));
    }
}

/// Settings every hub window shares: its own WebView data folder (the app's
/// windows keep theirs) and, on Windows, the software renderer for Processor.
pub fn prepare<'a, R: Runtime, M: Manager<R>>(
    builder: WebviewWindowBuilder<'a, R, M>,
    app: &AppHandle,
) -> WebviewWindowBuilder<'a, R, M> {
    let mut builder = builder;
    if let Ok(dir) = app.path().app_local_data_dir() {
        builder = builder.data_directory(dir.join("hub-webview"));
    }
    if cfg!(windows) {
        let gpu = get(app).map_or(GpuMode::default(), |relay| relay.gpu);
        builder = builder.additional_browser_args(&relay::webview2_args(gpu));
    }
    builder
}
