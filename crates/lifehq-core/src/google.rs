//! Google Calendar for the planner: read the calendars you pick (your timetable), and keep
//! one calendar that LifeHQ made ("LifeHQ") in step with the plan.
//!
//! Sign-in is Google's flow for desktop apps: the browser opens Google's page, Google sends
//! the answer back to a one-off address on this computer (127.0.0.1), and PKCE proves the
//! answer is ours. The app asks only for what it needs: to list your calendars, to read
//! their events, and to manage calendars it created itself, never your other ones.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use base64::Engine;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

use crate::{Error, Result};

pub const SCOPES: &str = "https://www.googleapis.com/auth/calendar.app.created \
https://www.googleapis.com/auth/calendar.calendarlist.readonly \
https://www.googleapis.com/auth/calendar.events.readonly";

/// Marks the events LifeHQ wrote, so it only ever changes its own.
const MARK: &str = "lifehq";

#[derive(Clone, Debug)]
pub struct Endpoints {
    pub auth: String,
    pub token: String,
    pub revoke: String,
    pub api: String,
}

impl Default for Endpoints {
    fn default() -> Self {
        Self {
            auth: "https://accounts.google.com/o/oauth2/v2/auth".into(),
            token: "https://oauth2.googleapis.com/token".into(),
            revoke: "https://oauth2.googleapis.com/revoke".into(),
            api: "https://www.googleapis.com/calendar/v3".into(),
        }
    }
}

/// Your own Google sign-in client (made once in Google Cloud), and what sign-in gave back.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Account {
    pub client_id: String,
    pub client_secret: String,
    pub refresh_token: String,
    /// The "LifeHQ" calendar, once made.
    pub calendar_id: String,
}

/// A one-off secret for one sign-in (PKCE): Google gets its hash first, the secret after.
pub struct Pkce {
    pub verifier: String,
    pub challenge: String,
    pub state: String,
}

impl Pkce {
    pub fn new() -> Self {
        let verifier = random_text(48);
        let challenge = b64(&Sha256::digest(verifier.as_bytes()));
        Self {
            verifier,
            challenge,
            state: random_text(16),
        }
    }
}

impl Default for Pkce {
    fn default() -> Self {
        Self::new()
    }
}

/// The address of Google's sign-in page for this sign-in.
pub fn auth_url(endpoints: &Endpoints, client_id: &str, redirect: &str, pkce: &Pkce) -> String {
    let query = [
        ("client_id", client_id),
        ("redirect_uri", redirect),
        ("response_type", "code"),
        ("scope", SCOPES),
        ("code_challenge", &pkce.challenge),
        ("code_challenge_method", "S256"),
        ("state", &pkce.state),
        // A refresh token, so the plan keeps updating without signing in again.
        ("access_type", "offline"),
        ("prompt", "consent"),
    ];
    let encoded: Vec<String> = query
        .iter()
        .map(|(k, v)| format!("{k}={}", encode(v)))
        .collect();
    format!("{}?{}", endpoints.auth, encoded.join("&"))
}

/// Reads Google's answer from the path it redirected to ("/?state=…&code=…").
pub fn read_redirect(path_and_query: &str, state: &str) -> Result<String> {
    let query = path_and_query.split_once('?').map(|(_, q)| q).unwrap_or("");
    let mut code = None;
    let mut got_state = None;
    let mut error = None;
    for pair in query.split('&') {
        let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
        let value = decode(value);
        match key {
            "code" => code = Some(value),
            "state" => got_state = Some(value),
            "error" => error = Some(value),
            _ => {}
        }
    }
    if let Some(error) = error {
        return Err(Error::Web(if error == "access_denied" {
            "Google sign-in was cancelled".into()
        } else {
            format!("Google said: {error}")
        }));
    }
    if got_state.as_deref() != Some(state) {
        return Err(Error::Web(
            "that answer wasn't for this sign-in: try again".into(),
        ));
    }
    code.filter(|c| !c.is_empty())
        .ok_or_else(|| Error::Web("Google sent no code: try again".into()))
}

#[derive(Debug, Deserialize)]
struct TokenAnswer {
    access_token: String,
    #[serde(default)]
    expires_in: u64,
    #[serde(default)]
    refresh_token: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct CalendarInfo {
    pub id: String,
    pub name: String,
    pub primary: bool,
    /// Made by LifeHQ: never read as a timetable.
    pub lifehq: bool,
    pub color: String,
}

/// An event of a calendar you picked.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Event {
    pub id: String,
    pub title: String,
    /// RFC 3339 times, or plain dates ("2026-12-17") for all-day events.
    pub start: String,
    pub end: String,
    pub all_day: bool,
    /// Marked "free": on the calendar, but it takes no time (birthdays, holidays).
    pub free: bool,
    pub location: String,
    pub calendar: String,
}

/// One block of the plan, as an event in the LifeHQ calendar.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Wanted {
    pub id: String,
    pub title: String,
    pub start: String,
    pub end: String,
    #[serde(default)]
    pub description: String,
    /// Google's event colour, "1" to "11".
    #[serde(default)]
    pub color: String,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Remote {
    pub event_id: String,
    pub wanted: Wanted,
}

#[derive(Debug, Default, PartialEq)]
pub struct Changes {
    pub add: Vec<Wanted>,
    pub change: Vec<(String, Wanted)>,
    pub remove: Vec<String>,
}

#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Pushed {
    pub added: usize,
    pub changed: usize,
    pub removed: usize,
}

/// What has to happen to the LifeHQ calendar so it shows `wanted`.
pub fn diff(wanted: &[Wanted], remote: &[Remote]) -> Changes {
    let mut changes = Changes::default();
    let mut seen = std::collections::HashSet::new();
    for event in remote {
        let keep = wanted.iter().find(|w| w.id == event.wanted.id);
        match keep {
            // The same block twice (two computers once raced): keep one.
            Some(_) if !seen.insert(event.wanted.id.clone()) => {
                changes.remove.push(event.event_id.clone())
            }
            Some(w) if !same(w, &event.wanted) => {
                changes.change.push((event.event_id.clone(), w.clone()))
            }
            Some(_) => {}
            None => changes.remove.push(event.event_id.clone()),
        }
    }
    for w in wanted {
        if !remote.iter().any(|r| r.wanted.id == w.id) {
            changes.add.push(w.clone());
        }
    }
    changes
}

fn same(a: &Wanted, b: &Wanted) -> bool {
    a.title == b.title
        && a.description == b.description
        && a.color == b.color
        && to_unix(&a.start) == to_unix(&b.start)
        && to_unix(&a.end) == to_unix(&b.end)
}

pub struct Google {
    endpoints: Endpoints,
    agent: ureq::Agent,
    account: Mutex<Account>,
    access: Mutex<Option<(String, Instant)>>,
}

impl Google {
    pub fn new(account: Account, endpoints: Endpoints) -> Self {
        let local = endpoints.api.starts_with("http://127.0.0.1");
        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(30))
            .try_proxy_from_env(!local)
            .build();
        Self {
            endpoints,
            agent,
            account: Mutex::new(account),
            access: Mutex::new(None),
        }
    }

    pub fn account(&self) -> Account {
        self.account.lock().expect("google account").clone()
    }

    /// Swaps the code from the sign-in page for tokens; returns the account to save.
    pub fn finish_sign_in(&self, code: &str, verifier: &str, redirect: &str) -> Result<Account> {
        let account = self.account();
        let answer: TokenAnswer = self.token_request(&[
            ("client_id", &account.client_id),
            ("client_secret", &account.client_secret),
            ("code", code),
            ("code_verifier", verifier),
            ("grant_type", "authorization_code"),
            ("redirect_uri", redirect),
        ])?;
        let refresh = answer.refresh_token.clone().ok_or_else(|| {
            Error::Web("Google gave no lasting sign-in: remove LifeHQ in your Google account's connections and try again".into())
        })?;
        self.remember(&answer);
        let mut account = self.account.lock().expect("google account");
        account.refresh_token = refresh;
        Ok(account.clone())
    }

    /// Lets go of the sign-in at Google too.
    pub fn sign_out(&self) -> Result<()> {
        let token = self.account().refresh_token;
        if token.is_empty() {
            return Ok(());
        }
        self.agent
            .post(&self.endpoints.revoke)
            .send_form(&[("token", &token)])
            .map(|_| ())
            .or_else(|e| match e {
                // Already gone at Google: nothing left to do.
                ureq::Error::Status(400, _) => Ok(()),
                other => Err(web(other)),
            })
    }

    pub fn calendars(&self) -> Result<Vec<CalendarInfo>> {
        let mut result = Vec::new();
        let mut page: Option<String> = None;
        loop {
            let mut query = vec![("maxResults", "250".to_string())];
            if let Some(token) = &page {
                query.push(("pageToken", token.clone()));
            }
            let body = self.get("/users/me/calendarList", &query)?;
            let made = self.account().calendar_id;
            for item in body["items"].as_array().into_iter().flatten() {
                let id = text(item, "id");
                result.push(CalendarInfo {
                    lifehq: !made.is_empty() && id == made,
                    name: if item["summaryOverride"].is_string() {
                        text(item, "summaryOverride")
                    } else {
                        text(item, "summary")
                    },
                    primary: item["primary"].as_bool().unwrap_or(false),
                    color: text(item, "backgroundColor"),
                    id,
                });
            }
            page = body["nextPageToken"].as_str().map(str::to_string);
            if page.is_none() {
                return Ok(result);
            }
        }
    }

    /// The events of a calendar between two times (each repeat of a repeating event on its own).
    pub fn events(&self, calendar: &str, from: &str, to: &str) -> Result<Vec<Event>> {
        let items = self.event_items(calendar, from, to, None)?;
        Ok(items
            .iter()
            .filter(|item| item["status"].as_str() != Some("cancelled"))
            .map(|item| {
                let all_day = item["start"]["date"].is_string();
                let when = |key: &str| {
                    if all_day {
                        text(&item[key], "date")
                    } else {
                        text(&item[key], "dateTime")
                    }
                };
                Event {
                    id: text(item, "id"),
                    title: text(item, "summary"),
                    start: when("start"),
                    end: when("end"),
                    all_day,
                    free: item["transparency"].as_str() == Some("transparent"),
                    location: text(item, "location"),
                    calendar: calendar.to_string(),
                }
            })
            .collect())
    }

    /// The LifeHQ calendar's id, making the calendar the first time (or finding it again).
    pub fn lifehq_calendar(&self, time_zone: &str) -> Result<String> {
        let known = self.account().calendar_id;
        if !known.is_empty() {
            return Ok(known);
        }
        let body = self.send(
            "POST",
            "/calendars",
            &json!({
                "summary": "LifeHQ",
                "description": "Your plan from LifeHQ: tasks, hobbies, projects and trips. LifeHQ updates this calendar; changes made here are replaced.",
                "timeZone": time_zone,
            }),
        )?;
        let id = text(&body, "id");
        self.account.lock().expect("google account").calendar_id = id.clone();
        Ok(id)
    }

    /// Makes the LifeHQ calendar show `wanted` between `from` and `to`, touching only its own events.
    pub fn push(&self, calendar: &str, from: &str, to: &str, wanted: &[Wanted]) -> Result<Pushed> {
        let remote: Vec<Remote> = self
            .event_items(calendar, from, to, Some(format!("{MARK}=1")))?
            .iter()
            .filter(|item| item["status"].as_str() != Some("cancelled"))
            .filter_map(|item| {
                let id = item["extendedProperties"]["private"]["lifehqId"].as_str()?;
                Some(Remote {
                    event_id: text(item, "id"),
                    wanted: Wanted {
                        id: id.to_string(),
                        title: text(item, "summary"),
                        start: text(&item["start"], "dateTime"),
                        end: text(&item["end"], "dateTime"),
                        description: text(item, "description"),
                        color: text(item, "colorId"),
                    },
                })
            })
            .collect();
        let changes = diff(wanted, &remote);
        let path = format!("/calendars/{}/events", encode(calendar));
        for event in &changes.remove {
            self.delete(&format!("{path}/{}", encode(event)))?;
        }
        for (event, w) in &changes.change {
            self.send("PATCH", &format!("{path}/{}", encode(event)), &body_of(w))?;
        }
        for w in &changes.add {
            self.send("POST", &path, &body_of(w))?;
        }
        Ok(Pushed {
            added: changes.add.len(),
            changed: changes.change.len(),
            removed: changes.remove.len(),
        })
    }

    fn event_items(
        &self,
        calendar: &str,
        from: &str,
        to: &str,
        mark: Option<String>,
    ) -> Result<Vec<Value>> {
        let mut items = Vec::new();
        let mut page: Option<String> = None;
        let path = format!("/calendars/{}/events", encode(calendar));
        loop {
            let mut query = vec![
                ("timeMin", from.to_string()),
                ("timeMax", to.to_string()),
                ("singleEvents", "true".to_string()),
                ("orderBy", "startTime".to_string()),
                ("maxResults", "2500".to_string()),
            ];
            if let Some(mark) = &mark {
                query.push(("privateExtendedProperty", mark.clone()));
            }
            if let Some(token) = &page {
                query.push(("pageToken", token.clone()));
            }
            let body = self.get(&path, &query)?;
            items.extend(body["items"].as_array().cloned().unwrap_or_default());
            page = body["nextPageToken"].as_str().map(str::to_string);
            if page.is_none() {
                return Ok(items);
            }
        }
    }

    fn get(&self, path: &str, query: &[(&str, String)]) -> Result<Value> {
        let mut request = self
            .agent
            .get(&format!("{}{path}", self.endpoints.api))
            .set("Authorization", &format!("Bearer {}", self.token()?));
        for (key, value) in query {
            request = request.query(key, value);
        }
        request.call().map_err(web)?.into_json().map_err(io)
    }

    fn send(&self, method: &str, path: &str, body: &Value) -> Result<Value> {
        let response = self
            .agent
            .request(method, &format!("{}{path}", self.endpoints.api))
            .set("Authorization", &format!("Bearer {}", self.token()?))
            .send_json(body.clone())
            .map_err(web)?;
        response.into_json().map_err(io)
    }

    fn delete(&self, path: &str) -> Result<()> {
        let result = self
            .agent
            .delete(&format!("{}{path}", self.endpoints.api))
            .set("Authorization", &format!("Bearer {}", self.token()?))
            .call();
        match result {
            Ok(_) | Err(ureq::Error::Status(404 | 410, _)) => Ok(()),
            Err(e) => Err(web(e)),
        }
    }

    /// A fresh access token, from the refresh token when the old one is (nearly) out.
    fn token(&self) -> Result<String> {
        if let Some((token, until)) = self.access.lock().expect("google token").clone() {
            if Instant::now() < until {
                return Ok(token);
            }
        }
        let account = self.account();
        if account.refresh_token.is_empty() {
            return Err(Error::Web(
                "not signed in to Google: connect in Settings → Planner".into(),
            ));
        }
        let answer: TokenAnswer = self.token_request(&[
            ("client_id", &account.client_id),
            ("client_secret", &account.client_secret),
            ("refresh_token", &account.refresh_token),
            ("grant_type", "refresh_token"),
        ])?;
        Ok(self.remember(&answer))
    }

    fn remember(&self, answer: &TokenAnswer) -> String {
        let life = Duration::from_secs(answer.expires_in.max(120) - 60);
        *self.access.lock().expect("google token") =
            Some((answer.access_token.clone(), Instant::now() + life));
        answer.access_token.clone()
    }

    fn token_request<T: for<'de> Deserialize<'de>>(&self, form: &[(&str, &str)]) -> Result<T> {
        match self.agent.post(&self.endpoints.token).send_form(form) {
            Ok(response) => response.into_json().map_err(io),
            Err(ureq::Error::Status(_, response)) => {
                let body: Value = response.into_json().unwrap_or_default();
                Err(Error::Web(match body["error"].as_str() {
                    Some("invalid_grant") => "Google signed LifeHQ out (in Testing mode that happens after 7 days): connect again in Settings → Planner".into(),
                    Some("invalid_client") => "Google doesn't know that client ID or secret: check them in Settings → Planner".into(),
                    Some(other) => format!("Google sign-in failed: {other}"),
                    None => "Google sign-in failed".into(),
                }))
            }
            Err(e) => Err(web(e)),
        }
    }
}

fn body_of(w: &Wanted) -> Value {
    let mut body = json!({
        "summary": w.title,
        "description": w.description,
        "start": { "dateTime": w.start },
        "end": { "dateTime": w.end },
        "reminders": { "useDefault": false },
        "transparency": "opaque",
        "extendedProperties": { "private": { MARK: "1", "lifehqId": w.id } },
    });
    if !w.color.is_empty() {
        body["colorId"] = json!(w.color);
    }
    body
}

fn web(error: ureq::Error) -> Error {
    match error {
        ureq::Error::Status(401, _) => {
            Error::Web("Google refused the sign-in: connect again in Settings → Planner".into())
        }
        ureq::Error::Status(403, response) => {
            let body: Value = response.into_json().unwrap_or_default();
            let reason = body["error"]["message"].as_str().unwrap_or("not allowed");
            Error::Web(format!("Google said no: {reason}"))
        }
        ureq::Error::Status(code, _) => Error::Web(format!("Google Calendar answered {code}")),
        other => Error::Web(format!("can't reach Google: {other}")),
    }
}

fn io(error: std::io::Error) -> Error {
    Error::Web(format!("Google sent something odd: {error}"))
}

fn text(value: &Value, key: &str) -> String {
    value[key].as_str().unwrap_or("").to_string()
}

fn random_text(bytes: usize) -> String {
    let mut buf = vec![0u8; bytes];
    rand::thread_rng().fill_bytes(&mut buf);
    b64(&buf)
}

fn b64(bytes: &[u8]) -> String {
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
}

/// Percent-encoding for query values and path parts (calendar ids hold '@' and '#').
pub fn encode(value: &str) -> String {
    value
        .bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                (b as char).to_string()
            }
            _ => format!("%{b:02X}"),
        })
        .collect()
}

fn decode(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'+' => out.push(b' '),
            b'%' if i + 2 < bytes.len() => {
                let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).unwrap_or("");
                match u8::from_str_radix(hex, 16) {
                    Ok(b) => {
                        out.push(b);
                        i += 2;
                    }
                    Err(_) => out.push(b'%'),
                }
            }
            b => out.push(b),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Seconds since 1970 for an RFC 3339 time ("2026-12-17T09:00:00+01:00", "…Z", "….123Z").
pub fn to_unix(time: &str) -> Option<i64> {
    let (date, rest) = time.split_once('T')?;
    let mut parts = date.split('-').map(|p| p.parse::<i64>().ok());
    let (y, m, d) = (parts.next()??, parts.next()??, parts.next()??);
    let (clock, offset) = match rest.find(['Z', 'z', '+', '-']) {
        Some(at) => rest.split_at(at),
        None => (rest, "Z"),
    };
    let mut hms = clock.split(':');
    let h: i64 = hms.next()?.parse().ok()?;
    let min: i64 = hms.next()?.parse().ok()?;
    let s: i64 = hms
        .next()
        .map(|s| s.split('.').next().unwrap_or("0").parse().ok())
        .unwrap_or(Some(0))?;
    let shift = match offset.as_bytes().first() {
        Some(b'+') | Some(b'-') => {
            let sign = if offset.starts_with('-') { -1 } else { 1 };
            let (oh, om) = offset[1..]
                .split_once(':')
                .unwrap_or((&offset[1..3], &offset[3..]));
            sign * (oh.parse::<i64>().ok()? * 3600 + om.parse::<i64>().ok()? * 60)
        }
        _ => 0,
    };
    // Days from the civil date (Howard Hinnant's algorithm).
    let y2 = if m <= 2 { y - 1 } else { y };
    let era = y2.div_euclid(400);
    let yoe = y2 - era * 400;
    let doy = (153 * (m + if m > 2 { -3 } else { 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146097 + doe - 719468;
    Some(days * 86400 + h * 3600 + min * 60 + s - shift)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{BufRead, BufReader, Read, Write};
    use std::net::TcpListener;
    use std::sync::Arc;

    #[test]
    fn reads_times_with_any_offset() {
        assert_eq!(to_unix("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(
            to_unix("2026-12-17T09:00:00+01:00"),
            to_unix("2026-12-17T08:00:00Z")
        );
        assert_eq!(
            to_unix("2026-12-17T08:00:00.000Z"),
            to_unix("2026-12-17T08:00:00Z")
        );
        assert_eq!(
            to_unix("2026-03-01T00:30:00-05:00"),
            to_unix("2026-03-01T05:30:00Z")
        );
        assert_eq!(to_unix("2024-02-29T12:00:00Z"), Some(1_709_208_000));
        assert_eq!(to_unix("someday"), None);
    }

    fn wanted(id: &str, start: &str) -> Wanted {
        Wanted {
            id: id.into(),
            title: "Guitar".into(),
            start: start.into(),
            end: "2026-12-17T20:00:00Z".into(),
            description: String::new(),
            color: "9".into(),
        }
    }

    #[test]
    fn changes_only_what_differs() {
        let remote = vec![
            Remote {
                event_id: "e1".into(),
                wanted: wanted("a", "2026-12-17T20:00:00+01:00"),
            },
            Remote {
                event_id: "e2".into(),
                wanted: wanted("b", "2026-12-17T18:00:00Z"),
            },
            Remote {
                event_id: "e3".into(),
                wanted: wanted("gone", "2026-12-17T18:00:00Z"),
            },
            Remote {
                event_id: "e4".into(),
                wanted: wanted("a", "2026-12-17T19:00:00Z"),
            },
        ];
        let want = vec![
            wanted("a", "2026-12-17T19:00:00.000Z"),
            wanted("b", "2026-12-17T18:30:00Z"),
            wanted("new", "2026-12-18T18:00:00Z"),
        ];
        let changes = diff(&want, &remote);
        assert_eq!(
            changes
                .add
                .iter()
                .map(|w| w.id.as_str())
                .collect::<Vec<_>>(),
            ["new"]
        );
        assert_eq!(
            changes
                .change
                .iter()
                .map(|c| c.0.as_str())
                .collect::<Vec<_>>(),
            ["e2"]
        );
        // "a" exists twice: the copy goes; "gone" is no longer planned.
        assert_eq!(changes.remove, ["e3", "e4"]);
    }

    #[test]
    fn reads_the_redirect_and_checks_it_is_ours() {
        assert_eq!(
            read_redirect("/?state=abc&code=4%2F0Ab_c&scope=x", "abc").unwrap(),
            "4/0Ab_c"
        );
        assert!(read_redirect("/?state=other&code=1", "abc").is_err());
        let cancelled = read_redirect("/?error=access_denied&state=abc", "abc").unwrap_err();
        assert!(cancelled.to_string().contains("cancelled"));
        let pkce = Pkce::new();
        assert_eq!(
            pkce.challenge,
            b64(&Sha256::digest(pkce.verifier.as_bytes()))
        );
        let url = auth_url(
            &Endpoints::default(),
            "id.apps",
            "http://127.0.0.1:5000",
            &pkce,
        );
        assert!(url.contains("redirect_uri=http%3A%2F%2F127.0.0.1%3A5000"));
        assert!(url.contains("code_challenge_method=S256") && url.contains("access_type=offline"));
        assert!(url.contains("calendar.app.created"));
    }

    /// A stub Google: answers by path, and records what was asked.
    fn stub(answers: Vec<(&'static str, &'static str)>) -> (Endpoints, Arc<Mutex<Vec<String>>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let log = Arc::new(Mutex::new(Vec::new()));
        let seen = log.clone();
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let mut reader = BufReader::new(stream.try_clone().unwrap());
                let mut first = String::new();
                reader.read_line(&mut first).unwrap();
                let mut length = 0;
                loop {
                    let mut line = String::new();
                    reader.read_line(&mut line).unwrap();
                    if line == "\r\n" || line.is_empty() {
                        break;
                    }
                    if let Some(v) = line.to_lowercase().strip_prefix("content-length:") {
                        length = v.trim().parse().unwrap_or(0);
                    }
                }
                let mut body = vec![0; length];
                reader.read_exact(&mut body).unwrap();
                let request = format!("{} {}", first.trim(), String::from_utf8_lossy(&body));
                let answer = answers
                    .iter()
                    .find(|(key, _)| request.contains(key))
                    .map(|(_, a)| *a)
                    .unwrap_or("{}");
                seen.lock().unwrap().push(request);
                let mut stream = stream;
                let _ = write!(stream, "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{answer}", answer.len());
            }
        });
        let endpoints = Endpoints {
            auth: format!("{base}/auth"),
            token: format!("{base}/token"),
            revoke: format!("{base}/revoke"),
            api: base,
        };
        (endpoints, log)
    }

    #[test]
    fn signs_in_reads_events_and_pushes_the_plan() {
        let (endpoints, log) = stub(vec![
            (
                "grant_type=authorization_code",
                r#"{"access_token":"A1","expires_in":3600,"refresh_token":"R1"}"#,
            ),
            (
                "GET /calendars/uni%40group.calendar.google.com/events",
                r#"{"items":[
                {"id":"c1","summary":"Maths","start":{"dateTime":"2026-12-17T09:00:00+01:00"},"end":{"dateTime":"2026-12-17T11:00:00+01:00"},"location":"Aula 2"},
                {"id":"c2","summary":"Holiday","start":{"date":"2026-12-24"},"end":{"date":"2026-12-25"}},
                {"id":"c3","summary":"Free","transparency":"transparent","start":{"dateTime":"2026-12-17T12:00:00Z"},"end":{"dateTime":"2026-12-17T13:00:00Z"}},
                {"id":"c4","status":"cancelled"}]}"#,
            ),
            (
                "privateExtendedProperty=lifehq%3D1",
                r#"{"items":[
                {"id":"old","summary":"Guitar","start":{"dateTime":"2026-12-16T19:00:00Z"},"end":{"dateTime":"2026-12-16T20:00:00Z"},"extendedProperties":{"private":{"lifehq":"1","lifehqId":"gone"}}}]}"#,
            ),
            (
                "POST /calendars ",
                r#"{"id":"lifehq123@group.calendar.google.com"}"#,
            ),
        ]);
        let google = Google::new(
            Account {
                client_id: "id".into(),
                client_secret: "secret".into(),
                ..Default::default()
            },
            endpoints,
        );
        let account = google
            .finish_sign_in("CODE", "VERIFIER", "http://127.0.0.1:1")
            .unwrap();
        assert_eq!(account.refresh_token, "R1");

        let events = google
            .events(
                "uni@group.calendar.google.com",
                "2026-12-14T00:00:00Z",
                "2026-12-28T00:00:00Z",
            )
            .unwrap();
        assert_eq!(events.len(), 3);
        assert_eq!(events[0].start, "2026-12-17T09:00:00+01:00");
        assert!(events[1].all_day && !events[1].free);
        assert!(events[2].free, "shown, but not planned around");

        let calendar = google.lifehq_calendar("Europe/Madrid").unwrap();
        assert_eq!(calendar, "lifehq123@group.calendar.google.com");
        assert_eq!(
            google.lifehq_calendar("Europe/Madrid").unwrap(),
            calendar,
            "made only once"
        );

        let pushed = google
            .push(
                &calendar,
                "2026-12-14T00:00:00Z",
                "2026-12-28T00:00:00Z",
                &[wanted("g~1", "2026-12-17T19:00:00Z")],
            )
            .unwrap();
        assert_eq!(
            pushed,
            Pushed {
                added: 1,
                changed: 0,
                removed: 1
            }
        );

        let log = log.lock().unwrap();
        let exchange = log
            .iter()
            .find(|r| r.contains("authorization_code"))
            .unwrap();
        assert!(
            exchange.contains("code_verifier=VERIFIER")
                && exchange.contains("client_secret=secret")
        );
        assert!(log.iter().any(
            |r| r.starts_with("DELETE /calendars/lifehq123%40group.calendar.google.com/events/old")
        ));
        let added = log
            .iter()
            .find(|r| r.starts_with("POST /calendars/lifehq123"))
            .unwrap();
        assert!(added.contains(r#""lifehqId":"g~1""#) && added.contains(r#""colorId":"9""#));
        assert_eq!(
            log.iter()
                .filter(|r| r.starts_with("POST /calendars "))
                .count(),
            1
        );
    }
}
