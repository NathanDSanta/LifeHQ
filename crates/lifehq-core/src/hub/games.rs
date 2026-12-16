//! Knowing when a game runs, so the hub can step aside (see [`GameAction`](super::GameAction)).
//!
//! The desktop app asks a few probes every [`POLL_EVERY`]: on Linux whether
//! Feral's GameMode has clients and whether Steam is running a game, on
//! Windows whether a full-screen app has the screen. [`GameGuard`] turns those
//! looks into "a game started" and "the game ended", waiting [`RESUME_AFTER`]
//! before the end so a game that blinks out while loading doesn't wake the hub.

use std::time::{Duration, Instant};

/// How often the probes look.
pub const POLL_EVERY: Duration = Duration::from_secs(5);

/// The hub draws again this long after the last sign of a game.
pub const RESUME_AFTER: Duration = Duration::from_secs(5);

/// One way of telling whether a game runs.
pub trait Probe: Send {
    /// True or false, or None when this probe can't tell (not installed, no access).
    fn look(&mut self) -> Option<bool>;
}

/// Turns looks into changes: a game counts as running while any probe says
/// so, and for [`RESUME_AFTER`] after the last one did.
#[derive(Debug, Default)]
pub struct GameWatch {
    running: bool,
    last_seen: Option<Instant>,
}

impl GameWatch {
    /// One look at time `now`. Returns the new state when it changed.
    pub fn update(&mut self, now: Instant, game: bool) -> Option<bool> {
        if game {
            self.last_seen = Some(now);
        }
        let running = game
            || self
                .last_seen
                .is_some_and(|seen| now.saturating_duration_since(seen) < RESUME_AFTER);
        (running != self.running).then(|| {
            self.running = running;
            running
        })
    }

    pub fn running(&self) -> bool {
        self.running
    }
}

/// The probes and the watch together.
pub struct GameGuard {
    probes: Vec<Box<dyn Probe>>,
    watch: GameWatch,
}

impl GameGuard {
    pub fn new(probes: Vec<Box<dyn Probe>>) -> Self {
        Self {
            probes,
            watch: GameWatch::default(),
        }
    }

    /// Asks every probe (all of them, so none falls behind) and returns the
    /// new state when it changed.
    pub fn tick(&mut self, now: Instant) -> Option<bool> {
        let mut game = false;
        for probe in &mut self.probes {
            game |= probe.look() == Some(true);
        }
        self.watch.update(now, game)
    }

    /// When the guard is not wanted (the hub keeps drawing during games, or is
    /// off): no probes run and a running game is let go.
    pub fn idle(&mut self, now: Instant) -> Option<bool> {
        self.watch.last_seen = None;
        self.watch.update(now, false)
    }

    pub fn running(&self) -> bool {
        self.watch.running()
    }
}

/// Steam starts every game through its `reaper` with `SteamLaunch AppId=<id>`
/// on the command line. `cmdline` is `/proc/<pid>/cmdline`: arguments split by NUL bytes.
pub fn is_steam_game(cmdline: &[u8]) -> bool {
    let mut args = cmdline.split(|&b| b == 0);
    args.any(|arg| arg == b"SteamLaunch")
        && args.any(|arg| {
            arg.strip_prefix(b"AppId=")
                .is_some_and(|id| !id.is_empty() && id.iter().any(|&b| b != b'0'))
        })
}

/// `gdbus` prints a boolean reply as `(true,)`.
pub fn gdbus_true(output: &str) -> bool {
    output.trim() == "(true,)"
}

/// GameMode's `ClientCount` as printed by `gdbus`: `(<1>,)` or `(<int32 1>,)`.
pub fn gamemode_clients(output: &str) -> Option<u32> {
    let value = output.trim().strip_prefix("(<")?.split('>').next()?;
    value.rsplit(' ').next()?.parse().ok()
}

/// Windows' `SHQueryUserNotificationState`: 2 is a full-screen app (borderless
/// games report this), 3 a Direct3D game in exclusive full screen.
pub fn windows_state_is_game(state: i32) -> bool {
    matches!(state, 2 | 3)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(start: Instant, secs: u64) -> Instant {
        start + Duration::from_secs(secs)
    }

    #[test]
    fn starts_at_once_and_ends_after_a_pause() {
        let t = Instant::now();
        let mut watch = GameWatch::default();
        assert_eq!(watch.update(t, false), None);
        assert_eq!(watch.update(at(t, 5), true), Some(true));
        assert_eq!(watch.update(at(t, 10), true), None);
        // Gone for a moment (a loading screen): still running.
        assert_eq!(watch.update(at(t, 12), false), None);
        assert!(watch.running());
        assert_eq!(watch.update(at(t, 15), false), Some(false));
        assert!(!watch.running());
    }

    #[test]
    fn a_game_back_within_the_pause_never_ends() {
        let t = Instant::now();
        let mut watch = GameWatch::default();
        watch.update(t, true);
        assert_eq!(watch.update(at(t, 3), false), None);
        assert_eq!(watch.update(at(t, 6), true), None);
        assert_eq!(watch.update(at(t, 10), false), None);
        assert_eq!(watch.update(at(t, 11), false), Some(false));
    }

    struct Fake(Vec<Option<bool>>);
    impl Probe for Fake {
        fn look(&mut self) -> Option<bool> {
            if self.0.len() > 1 {
                self.0.remove(0)
            } else {
                self.0[0]
            }
        }
    }

    #[test]
    fn any_probe_is_enough_and_unknown_counts_as_no() {
        let t = Instant::now();
        let mut guard = GameGuard::new(vec![
            Box::new(Fake(vec![None])),
            Box::new(Fake(vec![Some(false), Some(true), Some(false)])),
        ]);
        assert_eq!(guard.tick(t), None);
        assert_eq!(guard.tick(at(t, 5)), Some(true));
        assert_eq!(guard.tick(at(t, 10)), Some(false));
    }

    #[test]
    fn idle_lets_a_game_go() {
        let t = Instant::now();
        let mut guard = GameGuard::new(vec![Box::new(Fake(vec![Some(true)]))]);
        assert_eq!(guard.tick(t), Some(true));
        assert_eq!(guard.idle(at(t, 1)), Some(false));
        assert!(!guard.running());
        assert_eq!(guard.tick(at(t, 2)), Some(true));
    }

    #[test]
    fn reads_steam_command_lines() {
        let reaper = b"/home/a/.steam/ubuntu12_32/reaper\0SteamLaunch\0AppId=1245620\0--\0game\0";
        assert!(is_steam_game(reaper));
        assert!(!is_steam_game(b"/usr/bin/steam\0-silent\0"));
        assert!(!is_steam_game(b"reaper\0SteamLaunch\0AppId=0\0"));
        assert!(!is_steam_game(b"vim\0AppId=12\0SteamLaunch\0"));
        assert!(!is_steam_game(b""));
    }

    #[test]
    fn reads_gdbus_replies() {
        assert_eq!(gamemode_clients("(<1>,)\n"), Some(1));
        assert_eq!(gamemode_clients("(<int32 0>,)"), Some(0));
        assert_eq!(gamemode_clients("Error: no such name"), None);
        assert!(gdbus_true("(true,)\n"));
        assert!(!gdbus_true("(false,)"));
    }

    #[test]
    fn full_screen_states_count_as_games() {
        assert!(windows_state_is_game(2));
        assert!(windows_state_is_game(3));
        assert!(!windows_state_is_game(5)); // accepts notifications: the desktop
        assert!(!windows_state_is_game(4)); // presentation mode
    }
}
