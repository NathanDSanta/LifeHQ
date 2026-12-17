//! The line protocol between the app and its hub process (`lifehq --hub`).
//!
//! The 3D hub and the desktop companion run in a second process, so the GPU
//! settings that can only be set when a WebView starts apply to them alone.
//! The two processes talk over the hub process's stdin and stdout: one JSON
//! message per line, each line starting with [`TAG`] so that anything else a
//! library prints there is ignored instead of breaking the stream.

use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

use super::{GpuMode, HubGraphics};

/// Starts every protocol line. The number is the protocol version.
pub const TAG: &str = "LHQ1 ";

/// The command-line flag that starts the hub process.
pub const HUB_FLAG: &str = "--hub";

/// The app passes these window events on to the hub process.
pub const TO_HUB: [&str; 3] = [
    "lifehq://settings-changed",
    "lifehq://hub-graphics",
    "lifehq://hub/music-state",
];

/// The hub process passes these window events on to the app.
pub const TO_APP: [&str; 6] = [
    "lifehq://settings-changed",
    "lifehq://hub/open",
    "lifehq://hub/vault-changed",
    "lifehq://hub/music-control",
    "lifehq://hub/music-ask",
    // A window wrote notes: the others reload theirs.
    "lifehq://window-wrote",
];

/// The hub's windows, and the app's music window the hub can ask for.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum HubWindow {
    Hub,
    Companion,
    Youtube,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Message {
    /// A window event to emit again on the other side. The payload is JSON text, kept as is.
    Event { name: String, payload: String },
    /// Open (or bring to the front) a window on the other side.
    Open { window: HubWindow },
    /// Close a window on the other side.
    Close { window: HubWindow },
    /// The hub changed the graphics settings. The app saves them and tells everyone.
    Graphics { graphics: HubGraphics },
    /// Which hub windows are open, so a restart can bring them back.
    Windows { hub: bool, companion: bool },
    /// The hub process changed files in the vault; the app's sync takes it from there.
    VaultChanged,
    /// Stop now (the app is quitting, or restarting the hub).
    Quit,
}

/// One protocol line, ending in a newline. JSON keeps any newline inside a value escaped.
pub fn encode(message: &Message) -> String {
    let json = serde_json::to_string(message).expect("messages always serialize");
    format!("{TAG}{json}\n")
}

/// Reads one line; anything that is not a protocol line (or is broken) gives None.
pub fn decode(line: &str) -> Option<Message> {
    let json = line.trim_end_matches(['\r', '\n']).strip_prefix(TAG)?;
    serde_json::from_str(json).ok()
}

/// The hub runs on the graphics card unless the mode says Processor.
pub fn software(gpu: GpuMode) -> bool {
    gpu == GpuMode::Processor
}

/// Environment for the hub process on Linux: Mesa's software renderer (llvmpipe)
/// for Processor. WebKitGTK's web and GPU processes inherit it.
pub fn linux_env(gpu: GpuMode) -> Vec<(&'static str, &'static str)> {
    if software(gpu) {
        vec![("LIBGL_ALWAYS_SOFTWARE", "1")]
    } else {
        Vec::new()
    }
}

/// Tauri's own WebView2 arguments; setting arguments replaces them, so they are repeated.
const WEBVIEW2_DEFAULTS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection";

/// WebView2 (Windows) arguments for the hub's windows: WARP, Windows' software
/// renderer, for Processor. Chromium no longer falls back to software on its own.
pub fn webview2_args(gpu: GpuMode) -> String {
    if software(gpu) {
        format!("{WEBVIEW2_DEFAULTS} --use-angle=d3d11-warp")
    } else {
        WEBVIEW2_DEFAULTS.to_string()
    }
}

/// When the hub process stops on its own, it is started again once. A second
/// stop within the window means something is wrong; then the user decides.
#[derive(Debug, Default)]
pub struct RestartPolicy {
    last: Option<Instant>,
}

impl RestartPolicy {
    pub const WINDOW: Duration = Duration::from_secs(60);

    /// True if the hub should be started again after a stop at `now`.
    pub fn should_restart(&mut self, now: Instant) -> bool {
        let again_soon = self
            .last
            .is_some_and(|last| now.duration_since(last) < Self::WINDOW);
        self.last = Some(now);
        !again_soon
    }
}

/// Remembers events that just came in from the other process, so the listener
/// that passes events on does not send them straight back.
#[derive(Debug, Default)]
pub struct Echoes {
    recent: Vec<(String, String)>,
}

impl Echoes {
    const KEEP: usize = 32;

    /// An event that is about to be emitted because the other side sent it.
    pub fn arrived(&mut self, name: &str, payload: &str) {
        if self.recent.len() >= Self::KEEP {
            self.recent.remove(0);
        }
        self.recent.push((name.to_owned(), payload.to_owned()));
    }

    /// True (once) if this event is one that just arrived, and must not go back.
    pub fn is_echo(&mut self, name: &str, payload: &str) -> bool {
        match self
            .recent
            .iter()
            .position(|(n, p)| n == name && p == payload)
        {
            Some(i) => {
                self.recent.remove(i);
                true
            }
            None => false,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn messages_round_trip_on_one_line() {
        let messages = [
            Message::Event {
                name: "lifehq://hub/open".into(),
                payload: r#""Diary/2026-12-10.md""#.into(),
            },
            Message::Open {
                window: HubWindow::Companion,
            },
            Message::Event {
                name: "lifehq://settings-changed".into(),
                payload: "{\"note\":\"line one\\nline two\"}".into(),
            },
            Message::Graphics {
                graphics: HubGraphics::default(),
            },
            Message::Windows {
                hub: true,
                companion: false,
            },
            Message::VaultChanged,
            Message::Quit,
        ];
        for message in messages {
            let line = encode(&message);
            assert!(line.ends_with('\n'));
            assert_eq!(line.matches('\n').count(), 1, "one line: {line}");
            assert_eq!(decode(&line), Some(message));
        }
    }

    #[test]
    fn ignores_lines_that_are_not_protocol() {
        assert_eq!(decode("Gtk-WARNING: something\n"), None);
        assert_eq!(decode("LHQ1 {broken"), None);
        assert_eq!(decode(r#"LHQ1 {"kind":"dance"}"#), None);
        assert_eq!(decode("LHQ1 {\"kind\":\"quit\"}\r\n"), Some(Message::Quit));
    }

    #[test]
    fn processor_mode_asks_for_software_rendering() {
        assert_eq!(
            linux_env(GpuMode::Processor),
            [("LIBGL_ALWAYS_SOFTWARE", "1")]
        );
        assert!(linux_env(GpuMode::Eco).is_empty());
        assert!(webview2_args(GpuMode::Processor).contains("--use-angle=d3d11-warp"));
        assert!(!webview2_args(GpuMode::Full).contains("warp"));
    }

    #[test]
    fn restarts_once_then_waits() {
        let mut policy = RestartPolicy::default();
        let t = Instant::now();
        assert!(policy.should_restart(t));
        assert!(!policy.should_restart(t + Duration::from_secs(5)));
        assert!(policy.should_restart(t + Duration::from_secs(5) + RestartPolicy::WINDOW));
    }

    #[test]
    fn an_arrived_event_is_not_sent_back_but_a_new_one_is() {
        let mut echoes = Echoes::default();
        echoes.arrived("lifehq://settings-changed", "{\"a\":1}");
        assert!(echoes.is_echo("lifehq://settings-changed", "{\"a\":1}"));
        assert!(!echoes.is_echo("lifehq://settings-changed", "{\"a\":1}"));
        assert!(!echoes.is_echo("lifehq://settings-changed", "{\"a\":2}"));
    }

    #[test]
    fn keeps_only_recent_arrivals() {
        let mut echoes = Echoes::default();
        for i in 0..100 {
            echoes.arrived("e", &i.to_string());
        }
        assert!(!echoes.is_echo("e", "0"));
        assert!(echoes.is_echo("e", "99"));
    }
}
