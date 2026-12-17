//! The app's side of the hub process. The 3D hub and the desktop companion run
//! in a second copy of LifeHQ (`lifehq --hub`), started when one of them opens.
//! That keeps a graphics-card problem away from your notes, lets the hub run at
//! a lower priority, and lets Processor mode start it on the software renderer.

use std::io::{BufRead, BufReader, Write};
use std::process::{ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Mutex, MutexGuard};
use std::thread;
use std::time::Instant;

use lifehq_core::hub::relay::{self, Echoes, HubWindow, Message, RestartPolicy};
use lifehq_core::hub::GpuMode;
use tauri::{AppHandle, Emitter, Listener, Manager};

use crate::{graphics, windows};

/// Tells the main window that the hub stopped, and whether it was started again.
pub const STOPPED: &str = "lifehq://hub/stopped";
/// The hub asks for the app: a note, a view, or just the main window.
const OPEN: &str = "lifehq://hub/open";

#[derive(Default)]
pub struct HubProcess {
    inner: Mutex<Inner>,
    echoes: Mutex<Echoes>,
}

#[derive(Default)]
struct Inner {
    running: Option<Running>,
    /// The hub windows open in the running process, as it last reported.
    open: OpenWindows,
    policy: RestartPolicy,
}

#[derive(Default, Clone, Copy)]
struct OpenWindows {
    hub: bool,
    companion: bool,
}

impl OpenWindows {
    fn with(mut self, window: HubWindow) -> Self {
        match window {
            HubWindow::Hub => self.hub = true,
            HubWindow::Companion => self.companion = true,
            HubWindow::Youtube => {}
        }
        self
    }

    fn list(self) -> Vec<HubWindow> {
        let mut list = Vec::new();
        if self.hub {
            list.push(HubWindow::Hub);
        }
        if self.companion {
            list.push(HubWindow::Companion);
        }
        list
    }
}

struct Running {
    pid: u32,
    stdin: ChildStdin,
    /// Set when we asked it to quit so it can start again with other settings;
    /// these windows open in the new process.
    reopen: Option<OpenWindows>,
}

impl Running {
    fn send(&mut self, message: &Message) -> Result<(), String> {
        self.stdin
            .write_all(relay::encode(message).as_bytes())
            .and_then(|_| self.stdin.flush())
            .map_err(|e| format!("the hub process is not answering: {e}"))
    }
}

impl HubProcess {
    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Opens a hub window, starting the hub process first if needed.
    pub fn open(&self, app: &AppHandle, window: HubWindow) -> Result<(), String> {
        let mut inner = self.lock();
        if let Some(running) = inner.running.as_mut() {
            if let Some(reopen) = running.reopen.as_mut() {
                *reopen = reopen.with(window);
                return Ok(());
            }
            return running.send(&Message::Open { window });
        }
        inner.running = Some(start(app, &[window])?);
        Ok(())
    }

    pub fn close(&self, window: HubWindow) -> Result<(), String> {
        match self.lock().running.as_mut() {
            Some(running) if running.reopen.is_none() => running.send(&Message::Close { window }),
            _ => Ok(()),
        }
    }

    /// Starts the hub process again with its windows, for settings that only
    /// apply when it starts (the software renderer).
    pub fn restart(&self) {
        let mut inner = self.lock();
        let open = inner.open;
        if let Some(running) = inner.running.as_mut() {
            if running.reopen.is_none() {
                running.reopen = Some(open);
                let _ = running.send(&Message::Quit);
            }
        }
    }

    fn send(&self, message: &Message) {
        if let Some(running) = self.lock().running.as_mut() {
            if running.reopen.is_none() {
                let _ = running.send(message);
            }
        }
    }

    /// A message from the hub process with this pid.
    fn handle(&self, app: &AppHandle, pid: u32, message: Message) {
        match message {
            Message::Event { name, payload } if relay::TO_APP.contains(&name.as_str()) => {
                if name == OPEN {
                    // The main window may not show itself (window permissions); do it here.
                    windows::show_main(app);
                }
                lock(&self.echoes).arrived(&name, &payload);
                let _ = app.emit_str(&name, payload);
            }
            Message::Open {
                window: HubWindow::Youtube,
            } => {
                tauri::async_runtime::spawn(windows::youtube_open(app.clone()));
            }
            Message::Graphics { graphics: next } => {
                if let Err(e) = graphics::apply(app, next) {
                    eprintln!("could not save hub graphics: {e}");
                }
            }
            Message::VaultChanged => crate::sync::poke(app),
            Message::Windows { hub, companion } => {
                let mut inner = self.lock();
                if inner.running.as_ref().is_some_and(|r| r.pid == pid) {
                    inner.open = OpenWindows { hub, companion };
                }
            }
            _ => {}
        }
    }

    /// The hub process with this pid has ended.
    fn ended(&self, app: &AppHandle, pid: u32, clean: bool) {
        let mut inner = self.lock();
        if !inner.running.as_ref().is_some_and(|r| r.pid == pid) {
            return;
        }
        let running = inner.running.take();
        let open = std::mem::take(&mut inner.open);
        if let Some(reopen) = running.and_then(|r| r.reopen) {
            // We asked it to quit: start it again with the new settings.
            inner.running = start_or_log(app, &reopen.list());
            return;
        }
        // It quits by itself when its last window closes; anything else is a crash.
        if clean || open.list().is_empty() {
            return;
        }
        let restarted = inner.policy.should_restart(Instant::now());
        if restarted {
            inner.running = start_or_log(app, &open.list());
        }
        drop(inner);
        eprintln!("the hub process stopped unexpectedly (restarted: {restarted})");
        let _ = app.emit(STOPPED, restarted);
    }
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|e| e.into_inner())
}

fn start_or_log(app: &AppHandle, windows: &[HubWindow]) -> Option<Running> {
    start(app, windows).map_err(|e| eprintln!("{e}")).ok()
}

/// Starts `lifehq --hub` and asks it to open these windows.
fn start(app: &AppHandle, windows: &[HubWindow]) -> Result<Running, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let gpu = graphics::current(app).gpu;
    let mut command = Command::new(exe);
    command
        .arg(relay::HUB_FLAG)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped());
    software_renderer(&mut command, gpu);
    lower_priority(&mut command);
    let mut child = command
        .spawn()
        .map_err(|e| format!("could not start the hub: {e}"))?;
    let pid = child.id();
    let stdin = child.stdin.take().ok_or("the hub process has no input")?;
    let stdout = child.stdout.take().ok_or("the hub process has no output")?;

    let reader = app.clone();
    thread::spawn(move || read(&reader, pid, stdout));
    let waiter = app.clone();
    thread::spawn(move || {
        let clean = child.wait().is_ok_and(|status| status.success());
        waiter.state::<HubProcess>().ended(&waiter, pid, clean);
    });

    let mut running = Running {
        pid,
        stdin,
        reopen: None,
    };
    for &window in windows {
        running.send(&Message::Open { window })?;
    }
    Ok(running)
}

fn read(app: &AppHandle, pid: u32, stdout: ChildStdout) {
    let hub = app.state::<HubProcess>();
    for line in BufReader::new(stdout).lines() {
        let Ok(line) = line else { break };
        match relay::decode(&line) {
            Some(message) => hub.handle(app, pid, message),
            // Anything else the hub process prints goes to our log.
            None => eprintln!("[hub] {line}"),
        }
    }
}

/// Processor mode: Mesa's software renderer on Linux. On Windows the hub's
/// windows ask WebView2 for WARP instead (see `hub_child`).
fn software_renderer(command: &mut Command, gpu: GpuMode) {
    if cfg!(target_os = "linux") {
        command.envs(relay::linux_env(gpu));
    }
}

/// The hub runs a little below normal priority, so games and the app come first.
#[cfg(unix)]
fn lower_priority(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    // SAFETY: runs in the new process just before it starts the hub; setpriority
    // is async-signal-safe and only changes that process.
    unsafe {
        command.pre_exec(|| {
            libc::setpriority(libc::PRIO_PROCESS, 0, 10);
            Ok(())
        });
    }
}

#[cfg(windows)]
fn lower_priority(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const BELOW_NORMAL_PRIORITY_CLASS: u32 = 0x0000_4000;
    command.creation_flags(BELOW_NORMAL_PRIORITY_CLASS);
}

#[cfg(not(any(unix, windows)))]
fn lower_priority(_command: &mut Command) {}

/// Passes the window events the hub needs on to the hub process.
pub fn relay_events(app: &AppHandle) {
    for name in relay::TO_HUB {
        let handle = app.clone();
        app.listen_any(name, move |event| {
            let hub = handle.state::<HubProcess>();
            if lock(&hub.echoes).is_echo(name, event.payload()) {
                return;
            }
            hub.send(&Message::Event {
                name: name.to_owned(),
                payload: event.payload().to_owned(),
            });
        });
    }
}

/// In the app process, the hub process's controls; None inside the hub process.
pub fn get(app: &AppHandle) -> Option<tauri::State<'_, HubProcess>> {
    app.try_state::<HubProcess>()
}
