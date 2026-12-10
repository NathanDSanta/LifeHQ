//! The game guard, in the hub process: looks for a running game every few
//! seconds and tells the hub's windows, which pause or draw lightly as the
//! hub graphics settings say (see `lifehq_core::hub::games`).

use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Instant;

use lifehq_core::hub::games::{GameGuard, Probe, POLL_EVERY};
use lifehq_core::hub::{GameAction, GpuMode};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::graphics;

/// Every hub window listens for this: true when a game started, false when it ended.
pub const EVENT: &str = "lifehq://hub/game";

#[derive(Default)]
pub struct GameState(AtomicBool);

#[tauri::command]
pub fn hub_game_get(state: State<GameState>) -> bool {
    state.0.load(Ordering::Relaxed)
}

/// Starts looking, for as long as the hub process runs.
pub fn watch(app: &AppHandle) {
    app.manage(GameState::default());
    let app = app.clone();
    thread::spawn(move || {
        let mut guard = GameGuard::new(probes());
        loop {
            let now = Instant::now();
            let wanted = graphics::current(&app);
            // Nothing to look for when the hub keeps drawing anyway, or is off.
            let change = if wanted.on_game == GameAction::Keep || wanted.gpu == GpuMode::Off {
                guard.idle(now)
            } else {
                guard.tick(now)
            };
            if let Some(running) = change {
                app.state::<GameState>().0.store(running, Ordering::Relaxed);
                let _ = app.emit(EVENT, running);
            }
            thread::sleep(POLL_EVERY);
        }
    });
}

#[cfg(target_os = "linux")]
fn probes() -> Vec<Box<dyn Probe>> {
    vec![Box::new(linux::GameMode::default()), Box::new(linux::Steam)]
}

#[cfg(windows)]
fn probes() -> Vec<Box<dyn Probe>> {
    vec![Box::new(windows::FullScreen)]
}

#[cfg(not(any(target_os = "linux", windows)))]
fn probes() -> Vec<Box<dyn Probe>> {
    Vec::new()
}

#[cfg(target_os = "linux")]
mod linux {
    use std::fs;
    use std::process::{Command, Stdio};

    use lifehq_core::hub::games::{gamemode_clients, gdbus_true, is_steam_game, Probe};

    const NAME: &str = "com.feralinteractive.GameMode";

    /// Feral's GameMode: games started with `gamemoderun` (Lutris, Heroic and
    /// many Steam setups do this) are its clients.
    #[derive(Default)]
    pub struct GameMode {
        /// No `gdbus` on this system: stop trying.
        missing: bool,
    }

    impl GameMode {
        fn gdbus(&mut self, args: &[&str]) -> Option<String> {
            if self.missing {
                return None;
            }
            let output = Command::new("gdbus")
                .args(["call", "--session"])
                .args(args)
                .stdin(Stdio::null())
                .stderr(Stdio::null())
                .output();
            match output {
                Ok(out) if out.status.success() => {
                    Some(String::from_utf8_lossy(&out.stdout).into())
                }
                Ok(_) => None,
                Err(_) => {
                    self.missing = true;
                    None
                }
            }
        }
    }

    impl Probe for GameMode {
        fn look(&mut self) -> Option<bool> {
            // Asking GameMode itself would start its daemon; ask the bus whether it runs first.
            let owner = self.gdbus(&[
                "--dest",
                "org.freedesktop.DBus",
                "--object-path",
                "/org/freedesktop/DBus",
                "--method",
                "org.freedesktop.DBus.NameHasOwner",
                NAME,
            ])?;
            if !gdbus_true(&owner) {
                return Some(false);
            }
            let count = self.gdbus(&[
                "--dest",
                NAME,
                "--object-path",
                "/com/feralinteractive/GameMode",
                "--method",
                "org.freedesktop.DBus.Properties.Get",
                NAME,
                "ClientCount",
            ])?;
            gamemode_clients(&count).map(|n| n > 0)
        }
    }

    /// Steam (native or Flatpak) runs each game under its `reaper` process.
    pub struct Steam;

    impl Probe for Steam {
        fn look(&mut self) -> Option<bool> {
            let found = fs::read_dir("/proc").ok()?.flatten().any(|entry| {
                let is_pid = entry
                    .file_name()
                    .to_str()
                    .is_some_and(|name| name.bytes().all(|b| b.is_ascii_digit()));
                is_pid && fs::read(entry.path().join("cmdline")).is_ok_and(|c| is_steam_game(&c))
            });
            Some(found)
        }
    }
}

#[cfg(windows)]
mod windows {
    use lifehq_core::hub::games::{windows_state_is_game, Probe};

    #[link(name = "shell32")]
    extern "system" {
        fn SHQueryUserNotificationState(state: *mut i32) -> i32;
    }

    #[link(name = "user32")]
    extern "system" {
        fn GetForegroundWindow() -> isize;
        fn GetWindowThreadProcessId(window: isize, process: *mut u32) -> u32;
    }

    /// Windows knows when a full-screen game or app has the screen.
    pub struct FullScreen;

    impl Probe for FullScreen {
        fn look(&mut self) -> Option<bool> {
            let mut state = 0;
            // SAFETY: plain Win32 calls that only write to the locals passed in.
            unsafe {
                if SHQueryUserNotificationState(&mut state) != 0 {
                    return None;
                }
                if !windows_state_is_game(state) {
                    return Some(false);
                }
                // A hub window in full screen is not a game.
                let mut owner = 0;
                GetWindowThreadProcessId(GetForegroundWindow(), &mut owner);
                Some(owner != std::process::id())
            }
        }
    }
}
