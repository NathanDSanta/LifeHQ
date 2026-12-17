//! Google Calendar sign-in and calls for the planner. The client, the sign-in and the
//! LifeHQ calendar's id are this computer's, kept in google.json in the app's config folder
//! (readable only by you), never in the vault.

use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use lifehq_core::google::{
    auth_url, read_redirect, Account, CalendarInfo, Endpoints, Event, Google, Pkce, Pushed, Wanted,
};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

use crate::device::{config_dir, load, save};

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default)]
struct Saved {
    account: Account,
    /// This computer writes the plan to the LifeHQ calendar.
    write: bool,
}

#[derive(Default)]
pub struct GoogleState {
    client: Mutex<Option<Arc<Google>>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    has_client: bool,
    connected: bool,
    writes: bool,
    calendar_id: String,
}

fn path(app: &AppHandle) -> std::path::PathBuf {
    config_dir(app).join("google.json")
}

fn read(app: &AppHandle) -> Saved {
    load(&path(app))
}

fn write(app: &AppHandle, saved: &Saved) -> Result<(), String> {
    save(&path(app), saved).map_err(|e| e.to_string())
}

fn status(saved: &Saved) -> Status {
    Status {
        has_client: !saved.account.client_id.is_empty(),
        connected: !saved.account.refresh_token.is_empty(),
        writes: saved.write,
        calendar_id: saved.account.calendar_id.clone(),
    }
}

/// One client per sign-in, so its access token is reused between calls.
fn client(app: &AppHandle, state: &GoogleState) -> Result<Arc<Google>, String> {
    let saved = read(app);
    if saved.account.refresh_token.is_empty() {
        return Err("Google Calendar isn't connected: connect it in Settings → Planner".into());
    }
    let mut cached = state.client.lock().expect("google client");
    if let Some(google) = cached.as_ref() {
        let known = google.account();
        if known.refresh_token == saved.account.refresh_token
            && known.client_id == saved.account.client_id
        {
            return Ok(google.clone());
        }
    }
    let google = Arc::new(Google::new(saved.account, Endpoints::default()));
    *cached = Some(google.clone());
    Ok(google)
}

/// Keeps what the client learned (the LifeHQ calendar's id) for next time.
fn keep_account(app: &AppHandle, google: &Google) -> Result<(), String> {
    let mut saved = read(app);
    let account = google.account();
    if saved.account.calendar_id != account.calendar_id {
        saved.account.calendar_id = account.calendar_id;
        write(app, &saved)?;
    }
    Ok(())
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn google_status(app: AppHandle) -> Status {
    status(&read(&app))
}

/// Your own sign-in client from Google Cloud (a "Desktop app" OAuth client).
#[tauri::command]
pub fn google_set_client(
    app: AppHandle,
    state: State<GoogleState>,
    client_id: String,
    client_secret: String,
) -> Result<Status, String> {
    let mut saved = read(&app);
    let (id, secret) = (
        client_id.trim().to_string(),
        client_secret.trim().to_string(),
    );
    if id != saved.account.client_id || secret != saved.account.client_secret {
        // Another client means signing in again.
        saved.account = Account {
            client_id: id,
            client_secret: secret,
            ..Default::default()
        };
        *state.client.lock().expect("google client") = None;
    }
    write(&app, &saved)?;
    Ok(status(&saved))
}

/// Signs in in the browser, then makes (or finds) the LifeHQ calendar.
#[tauri::command]
pub async fn google_connect(app: AppHandle, time_zone: String) -> Result<Status, String> {
    let saved = read(&app);
    if saved.account.client_id.is_empty() {
        return Err("add your Google client ID and secret first".into());
    }
    let opener = app.clone();
    let account = blocking(move || {
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
        let redirect = format!(
            "http://127.0.0.1:{}",
            listener.local_addr().map_err(|e| e.to_string())?.port()
        );
        let pkce = Pkce::new();
        let google = Google::new(saved.account.clone(), Endpoints::default());
        let url = auth_url(
            &Endpoints::default(),
            &saved.account.client_id,
            &redirect,
            &pkce,
        );
        {
            use tauri_plugin_opener::OpenerExt;
            opener
                .opener()
                .open_url(url, None::<&str>)
                .map_err(|e| e.to_string())?;
        }
        let code = wait_for_code(&listener, &pkce.state)?;
        let account = google
            .finish_sign_in(&code, &pkce.verifier, &redirect)
            .map_err(|e| e.to_string())?;
        google
            .lifehq_calendar(&time_zone)
            .map_err(|e| e.to_string())?;
        Ok(Account {
            calendar_id: google.account().calendar_id,
            ..account
        })
    })
    .await?;
    let saved = Saved {
        account,
        write: true,
    };
    write(&app, &saved)?;
    Ok(status(&saved))
}

/// Waits (up to five minutes) for the browser to come back from Google's page.
fn wait_for_code(listener: &TcpListener, state: &str) -> Result<String, String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let deadline = Instant::now() + Duration::from_secs(300);
    while Instant::now() < deadline {
        let Ok((stream, _)) = listener.accept() else {
            std::thread::sleep(Duration::from_millis(150));
            continue;
        };
        stream.set_nonblocking(false).map_err(|e| e.to_string())?;
        let mut line = String::new();
        BufReader::new(&stream)
            .read_line(&mut line)
            .map_err(|e| e.to_string())?;
        let target = line.split_whitespace().nth(1).unwrap_or("/");
        if !target.contains("state=") && !target.contains("error=") {
            let _ = (&stream).write_all(
                b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
            );
            continue;
        }
        let result = read_redirect(target, state).map_err(|e| e.to_string());
        let message = match &result {
            Ok(_) => "LifeHQ is connected to Google Calendar. You can close this tab.",
            Err(_) => "Google sign-in didn't finish. Go back to LifeHQ and try again.",
        };
        let page = format!(
            "<!doctype html><meta charset=utf-8><title>LifeHQ</title><body style=\"font:16px system-ui;display:grid;place-items:center;height:90vh;background:#121316;color:#e4e4e8\"><p>{message}</p>"
        );
        let _ = write!(
            &stream,
            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{page}",
            page.len()
        );
        return result;
    }
    Err("Google sign-in took too long: try again".into())
}

#[tauri::command]
pub async fn google_disconnect(
    app: AppHandle,
    state: State<'_, GoogleState>,
) -> Result<Status, String> {
    let mut saved = read(&app);
    let google = Google::new(saved.account.clone(), Endpoints::default());
    // Signed out here even if Google can't be reached; the grant then lapses on its own.
    let _ = blocking(move || google.sign_out().map_err(|e| e.to_string())).await;
    saved.account.refresh_token.clear();
    saved.account.calendar_id.clear();
    saved.write = false;
    *state.client.lock().expect("google client") = None;
    write(&app, &saved)?;
    Ok(status(&saved))
}

#[tauri::command]
pub fn google_set_write(app: AppHandle, on: bool) -> Result<Status, String> {
    let mut saved = read(&app);
    saved.write = on;
    write(&app, &saved)?;
    Ok(status(&saved))
}

#[tauri::command]
pub async fn google_calendars(
    app: AppHandle,
    state: State<'_, GoogleState>,
) -> Result<Vec<CalendarInfo>, String> {
    let google = client(&app, &state)?;
    blocking(move || google.calendars().map_err(|e| e.to_string())).await
}

/// The events of the calendars you picked, between two times.
#[tauri::command]
pub async fn google_events(
    app: AppHandle,
    state: State<'_, GoogleState>,
    calendars: Vec<String>,
    from: String,
    to: String,
) -> Result<Vec<Event>, String> {
    let google = client(&app, &state)?;
    let own = read(&app).account.calendar_id;
    blocking(move || {
        let mut events = Vec::new();
        for calendar in calendars.iter().filter(|c| **c != own) {
            events.extend(
                google
                    .events(calendar, &from, &to)
                    .map_err(|e| e.to_string())?,
            );
        }
        Ok(events)
    })
    .await
}

/// Puts the plan in the LifeHQ calendar, if this computer is the one that writes it.
#[tauri::command]
pub async fn google_push(
    app: AppHandle,
    state: State<'_, GoogleState>,
    from: String,
    to: String,
    events: Vec<Wanted>,
    time_zone: String,
) -> Result<Pushed, String> {
    if !read(&app).write {
        return Ok(Pushed::default());
    }
    let google = client(&app, &state)?;
    let keeper = google.clone();
    let pushed = blocking(move || {
        let calendar = google
            .lifehq_calendar(&time_zone)
            .map_err(|e| e.to_string())?;
        google
            .push(&calendar, &from, &to, &events)
            .map_err(|e| e.to_string())
    })
    .await?;
    keep_account(&app, &keeper)?;
    Ok(pushed)
}
