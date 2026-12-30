//! What other apps are playing: Spotify, a browser, a video player. Linux players say so
//! over D-Bus (MPRIS); on Windows it's what the volume pop-up shows.

use serde::Serialize;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Playing {
    /// Names the player to `media_control`.
    pub id: String,
    pub app: String,
    pub title: String,
    pub artist: String,
    pub playing: bool,
}

#[tauri::command]
pub async fn media_playing() -> Vec<Playing> {
    tauri::async_runtime::spawn_blocking(|| system::players().unwrap_or_default())
        .await
        .unwrap_or_default()
}

/// `action` is "toggle", "pause", "next" or "previous".
#[tauri::command]
pub async fn media_control(id: String, action: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || system::control(&id, &action))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(target_os = "linux")]
mod system {
    use super::Playing;
    use std::collections::HashMap;
    use std::sync::Mutex;
    use std::time::Duration;
    use zbus::blocking::{connection::Builder, Connection};
    use zbus::zvariant::OwnedValue;

    const PREFIX: &str = "org.mpris.MediaPlayer2.";
    const OBJECT: &str = "/org/mpris/MediaPlayer2";
    const PLAYER: &str = "org.mpris.MediaPlayer2.Player";
    const BUS: &str = "org.freedesktop.DBus";

    static CONNECTION: Mutex<Option<Connection>> = Mutex::new(None);

    fn connection() -> zbus::Result<Connection> {
        let mut kept = CONNECTION.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(open) = kept.as_ref() {
            return Ok(open.clone());
        }
        // A player that hangs must not hang this too.
        let made = Builder::session()?
            .method_timeout(Duration::from_secs(1))
            .build()?;
        Ok(kept.insert(made).clone())
    }

    pub fn players() -> zbus::Result<Vec<Playing>> {
        let bus = connection()?;
        let found = players_on(&bus, std::process::id());
        if found.is_err() {
            // The session bus went away: connect again next time.
            *CONNECTION.lock().unwrap_or_else(|e| e.into_inner()) = None;
        }
        found
    }

    pub(super) fn players_on(bus: &Connection, own: u32) -> zbus::Result<Vec<Playing>> {
        let reply = bus.call_method(
            Some(BUS),
            "/org/freedesktop/DBus",
            Some(BUS),
            "ListNames",
            &(),
        )?;
        let names: Vec<String> = reply.body().deserialize()?;
        Ok(names
            .into_iter()
            // playerctld repeats whichever player was used last.
            .filter(|n| n.starts_with(PREFIX) && !n.ends_with(".playerctld"))
            .filter(|n| !pid_of(bus, n).is_some_and(|pid| descends(pid, own)))
            .filter_map(|n| read(bus, n).ok())
            .filter(|p| !p.title.is_empty())
            .collect())
    }

    fn pid_of(bus: &Connection, name: &str) -> Option<u32> {
        let path = "/org/freedesktop/DBus";
        let method = "GetConnectionUnixProcessID";
        let reply = bus.call_method(Some(BUS), path, Some(BUS), method, &(name,));
        reply.ok()?.body().deserialize().ok()
    }

    /// LifeHQ's own web views play music too, from processes it started.
    fn descends(mut pid: u32, from: u32) -> bool {
        for _ in 0..16 {
            if pid == from {
                return true;
            }
            // "pid (name) state parent …", and the name may hold spaces and brackets.
            let stat = std::fs::read_to_string(format!("/proc/{pid}/stat")).unwrap_or_default();
            let parent = stat
                .rsplit(')')
                .next()
                .and_then(|rest| rest.split_whitespace().nth(1)?.parse().ok());
            match parent {
                Some(parent) if parent > 1 => pid = parent,
                _ => return false,
            }
        }
        false
    }

    fn properties(
        bus: &Connection,
        name: &str,
        interface: &str,
    ) -> zbus::Result<HashMap<String, OwnedValue>> {
        let properties = "org.freedesktop.DBus.Properties";
        bus.call_method(
            Some(name),
            OBJECT,
            Some(properties),
            "GetAll",
            &(interface,),
        )?
        .body()
        .deserialize()
    }

    fn read(bus: &Connection, name: String) -> zbus::Result<Playing> {
        let mut player = properties(bus, &name, PLAYER)?;
        let text = |value: Option<OwnedValue>| -> String {
            value
                .and_then(|v| String::try_from(v).ok())
                .unwrap_or_default()
        };
        let mut about: HashMap<String, OwnedValue> = player
            .remove("Metadata")
            .and_then(|v| v.try_into().ok())
            .unwrap_or_default();
        let artists: Vec<String> = about
            .remove("xesam:artist")
            .and_then(|v| v.try_into().ok())
            .unwrap_or_default();
        let app = text(properties(bus, &name, "org.mpris.MediaPlayer2")?.remove("Identity"));
        Ok(Playing {
            app: if app.is_empty() {
                name[PREFIX.len()..].to_string()
            } else {
                app
            },
            title: text(about.remove("xesam:title")),
            artist: artists.join(", "),
            playing: text(player.remove("PlaybackStatus")) == "Playing",
            id: name,
        })
    }

    pub fn control(id: &str, action: &str) -> Result<(), String> {
        control_on(&connection().map_err(|e| e.to_string())?, id, action)
    }

    pub(super) fn control_on(bus: &Connection, id: &str, action: &str) -> Result<(), String> {
        let method = match action {
            "toggle" => "PlayPause",
            "pause" => "Pause",
            "next" => "Next",
            "previous" => "Previous",
            _ => return Err(format!("There is no “{action}”")),
        };
        if !id.starts_with(PREFIX) {
            return Err("That isn't a player".into());
        }
        bus.call_method(Some(id), OBJECT, Some(PLAYER), method, &())
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
}

#[cfg(windows)]
mod system {
    use super::Playing;
    use windows::core::Result;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession as Session,
        GlobalSystemMediaTransportControlsSessionManager as Manager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    };

    fn sessions() -> Result<Vec<Session>> {
        Ok(Manager::RequestAsync()?
            .join()?
            .GetSessions()?
            .into_iter()
            .collect())
    }

    pub fn players() -> Result<Vec<Playing>> {
        Ok(sessions()?
            .iter()
            .filter_map(|s| read(s).ok())
            .filter(|p| !p.title.is_empty() && !is_own(&p.id))
            .collect())
    }

    /// LifeHQ's own web views show up as themselves, or as the app.
    fn is_own(id: &str) -> bool {
        let id = id.to_lowercase();
        id.contains("lifehq") || id.contains("webview2")
    }

    fn read(session: &Session) -> Result<Playing> {
        let id = session.SourceAppUserModelId()?.to_string();
        let about = session.TryGetMediaPropertiesAsync()?.join()?;
        Ok(Playing {
            app: short_name(&id),
            title: about.Title()?.to_string(),
            artist: about.Artist()?.to_string(),
            playing: session.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing,
            id,
        })
    }

    /// "Spotify.exe" and "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify" are both Spotify.
    fn short_name(id: &str) -> String {
        let last = id.rsplit(['!', '\\']).next().unwrap_or(id);
        last.trim_end_matches(".exe").to_string()
    }

    pub fn control(id: &str, action: &str) -> std::result::Result<(), String> {
        let run = || -> Result<bool> {
            for session in sessions()? {
                if session.SourceAppUserModelId()? != id {
                    continue;
                }
                return match action {
                    "toggle" => session.TryTogglePlayPauseAsync()?.join(),
                    "pause" => session.TryPauseAsync()?.join(),
                    "next" => session.TrySkipNextAsync()?.join(),
                    "previous" => session.TrySkipPreviousAsync()?.join(),
                    _ => Ok(false),
                };
            }
            Ok(false)
        };
        match run() {
            Ok(true) => Ok(()),
            Ok(false) => Err("The player didn't answer".into()),
            Err(e) => Err(e.to_string()),
        }
    }
}

#[cfg(not(any(target_os = "linux", windows)))]
mod system {
    use super::Playing;

    pub fn players() -> Result<Vec<Playing>, String> {
        Ok(Vec::new())
    }

    pub fn control(_id: &str, _action: &str) -> Result<(), String> {
        Err("Other players can't be controlled on this system".into())
    }
}

/// Against a made-up player on a real session bus; without one there is nothing to test.
#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::system::{control_on, players_on};
    use std::collections::HashMap;
    use std::sync::atomic::{AtomicBool, Ordering};
    use zbus::zvariant::Value;

    struct About;
    #[zbus::interface(name = "org.mpris.MediaPlayer2")]
    impl About {
        #[zbus(property)]
        fn identity(&self) -> &str {
            "Test Player"
        }
    }

    struct Player(AtomicBool);
    #[zbus::interface(name = "org.mpris.MediaPlayer2.Player")]
    impl Player {
        fn play_pause(&self) {
            self.0.fetch_xor(true, Ordering::SeqCst);
        }
        #[zbus(property)]
        fn playback_status(&self) -> &str {
            if self.0.load(Ordering::SeqCst) {
                "Playing"
            } else {
                "Paused"
            }
        }
        #[zbus(property)]
        fn metadata(&self) -> HashMap<&str, Value<'_>> {
            HashMap::from([
                ("xesam:title", Value::from("Riptide")),
                ("xesam:artist", Value::from(vec!["One", "Two"])),
                ("mpris:length", Value::from(1_000_i64)),
            ])
        }
    }

    #[test]
    fn finds_and_controls_another_player_but_not_our_own() {
        let Ok(builder) = zbus::blocking::connection::Builder::session() else {
            return;
        };
        let served = builder
            .name("org.mpris.MediaPlayer2.lifehqtest")
            .and_then(|b| b.serve_at("/org/mpris/MediaPlayer2", About))
            .and_then(|b| b.serve_at("/org/mpris/MediaPlayer2", Player(AtomicBool::new(true))))
            .and_then(|b| b.build());
        let (Ok(_served), Ok(bus)) = (served, zbus::blocking::Connection::session()) else {
            return;
        };
        let mine = |own| {
            let all = players_on(&bus, own).unwrap();
            all.into_iter().find(|p| p.id.ends_with("lifehqtest"))
        };
        let found = mine(u32::MAX).expect("the player is found");
        assert_eq!(
            (found.app.as_str(), found.title.as_str()),
            ("Test Player", "Riptide")
        );
        assert_eq!((found.artist.as_str(), found.playing), ("One, Two", true));
        control_on(&bus, &found.id, "toggle").unwrap();
        assert!(!mine(u32::MAX).unwrap().playing);
        assert!(control_on(&bus, "org.freedesktop.DBus", "toggle").is_err());
        assert!(mine(std::process::id()).is_none(), "ours is left out");
    }
}
