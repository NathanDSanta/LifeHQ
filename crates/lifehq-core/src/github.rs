//! GitHub for projects: sign in as a GitHub App (your own, installed on the repositories
//! you choose), read those repositories, their pull requests, branches and commits, and
//! save the pictures in pull requests; and, when you ask for it, make the changes the
//! GitHub page offers (open and merge pull requests, branches, releases, issues).
//!
//! Sign-in is GitHub's device flow: LifeHQ shows a short code, you type it at
//! github.com/login/device, and LifeHQ gets a user token limited to what both you and the
//! app may see. No client secret is involved: device-flow tokens refresh without one.

use std::collections::HashMap;
use std::io::Read;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{Error, Result};

#[derive(Clone, Debug)]
pub struct Endpoints {
    /// github.com, for the sign-in.
    pub web: String,
    /// api.github.com.
    pub api: String,
}

impl Default for Endpoints {
    fn default() -> Self {
        Self {
            web: "https://github.com".into(),
            api: "https://api.github.com".into(),
        }
    }
}

/// What the sign-in gave back. Kept on this computer only.
#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Tokens {
    pub access: String,
    /// Seconds since 1970 when `access` stops working; 0 if it never does.
    pub expires_at: u64,
    pub refresh: String,
    pub refresh_expires_at: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct DeviceCode {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
}

#[derive(Debug, PartialEq)]
pub enum Poll {
    /// Not typed in yet: ask again after `interval` seconds.
    Waiting(u64),
    Done(Tokens),
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn agent(base: &str) -> ureq::Agent {
    let local = base.starts_with("http://127.0.0.1");
    ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(30))
        .user_agent(concat!(
            "LifeHQ/",
            env!("CARGO_PKG_VERSION"),
            " (+https://github.com/NathanDSanta/LifeHQ)"
        ))
        .try_proxy_from_env(!local)
        .build()
}

/// Step 1 of the sign-in: a code for you to type at github.com/login/device.
pub fn start_sign_in(endpoints: &Endpoints, client_id: &str) -> Result<DeviceCode> {
    let body = form(endpoints, "/login/device/code", &[("client_id", client_id)])?;
    if let Some(error) = body["error"].as_str() {
        return Err(Error::Web(match error {
            "device_flow_disabled" => "the GitHub App doesn't allow device sign-in: turn on “Enable Device Flow” in its settings".into(),
            "incorrect_client_credentials" | "unauthorized_client" => "GitHub doesn't know that client ID: check it in Settings → GitHub".into(),
            other => format!("GitHub sign-in failed: {other}"),
        }));
    }
    serde_json::from_value(body).map_err(|e| Error::Web(format!("GitHub sent something odd: {e}")))
}

/// Step 2: has the code been typed in yet?
pub fn poll_sign_in(
    endpoints: &Endpoints,
    client_id: &str,
    device_code: &str,
    interval: u64,
) -> Result<Poll> {
    let body = form(
        endpoints,
        "/login/oauth/access_token",
        &[
            ("client_id", client_id),
            ("device_code", device_code),
            ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
        ],
    )?;
    match body["error"].as_str() {
        None => Ok(Poll::Done(tokens(&body))),
        Some("authorization_pending") => Ok(Poll::Waiting(interval)),
        Some("slow_down") => Ok(Poll::Waiting(
            body["interval"].as_u64().unwrap_or(interval + 5),
        )),
        Some("expired_token") | Some("token_expired") => {
            Err(Error::Web("the code expired: start again".into()))
        }
        Some("access_denied") => Err(Error::Web("the sign-in was cancelled on GitHub".into())),
        Some(other) => Err(Error::Web(format!("GitHub sign-in failed: {other}"))),
    }
}

/// A new access token from the refresh token (device-flow tokens need no secret).
pub fn refresh(endpoints: &Endpoints, client_id: &str, refresh_token: &str) -> Result<Tokens> {
    let body = form(
        endpoints,
        "/login/oauth/access_token",
        &[
            ("client_id", client_id),
            ("grant_type", "refresh_token"),
            ("refresh_token", refresh_token),
        ],
    )?;
    if let Some(error) = body["error"].as_str() {
        return Err(Error::Web(if error == "bad_refresh_token" {
            "GitHub signed LifeHQ out: sign in again in Settings → GitHub".into()
        } else {
            format!("GitHub sign-in failed: {error}")
        }));
    }
    Ok(tokens(&body))
}

fn tokens(body: &Value) -> Tokens {
    let at = now();
    let after = |key: &str| body[key].as_u64().map(|s| at + s).unwrap_or(0);
    Tokens {
        access: body["access_token"].as_str().unwrap_or("").to_string(),
        expires_at: after("expires_in"),
        refresh: body["refresh_token"].as_str().unwrap_or("").to_string(),
        refresh_expires_at: after("refresh_token_expires_in"),
    }
}

/// GitHub answers sign-in calls with 200 and an "error" field, so both are read the same way.
fn form(endpoints: &Endpoints, path: &str, fields: &[(&str, &str)]) -> Result<Value> {
    let response = agent(&endpoints.web)
        .post(&format!("{}{path}", endpoints.web))
        .set("Accept", "application/json")
        .send_form(fields);
    match response {
        Ok(r) => r.into_json().map_err(io),
        Err(ureq::Error::Status(_, r)) => r.into_json().map_err(io),
        Err(e) => Err(Error::Web(format!("can't reach GitHub: {e}"))),
    }
}

// ---- The API ---------------------------------------------------------------------------

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Repo {
    pub full_name: String,
    pub name: String,
    pub description: String,
    pub url: String,
    pub homepage: String,
    pub language: String,
    pub stars: u64,
    pub forks: u64,
    /// Issues and pull requests together, as GitHub counts them.
    pub open_issues: u64,
    pub private: bool,
    pub archived: bool,
    pub default_branch: String,
    pub pushed_at: String,
    pub topics: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Pull {
    pub number: u64,
    pub title: String,
    pub body: String,
    /// "open" or "closed".
    pub state: String,
    pub draft: bool,
    pub merged_at: String,
    pub closed_at: String,
    pub updated_at: String,
    pub created_at: String,
    pub url: String,
    pub branch: String,
    pub author: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Commit {
    pub sha: String,
    pub message: String,
    pub date: String,
    pub author: String,
    pub url: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Branch {
    pub name: String,
    pub sha: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Release {
    pub tag: String,
    pub name: String,
    pub published_at: String,
    pub url: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Picture {
    /// "png", "jpg", "gif" or "webp".
    pub extension: String,
    /// The bytes, base64-encoded for the trip to the app.
    pub data: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct User {
    pub login: String,
    pub name: String,
}

pub struct GitHub {
    endpoints: Endpoints,
    agent: ureq::Agent,
    token: String,
    /// Answers kept by address, so unchanged ones come back as "304 Not Modified",
    /// which don't count against the rate limit.
    cache: Mutex<HashMap<String, (String, Value)>>,
}

impl GitHub {
    pub fn new(endpoints: Endpoints, token: &str) -> Self {
        Self {
            agent: agent(&endpoints.api),
            endpoints,
            token: token.to_string(),
            cache: Mutex::new(HashMap::new()),
        }
    }

    pub fn user(&self) -> Result<User> {
        let body = self.get("/user")?;
        Ok(User {
            login: text(&body, "login"),
            name: text(&body, "name"),
        })
    }

    /// Every repository the app is installed on that you can see.
    pub fn repos(&self) -> Result<Vec<Repo>> {
        let installations = self.get("/user/installations?per_page=100")?;
        let mut repos = Vec::new();
        for installation in installations["installations"]
            .as_array()
            .into_iter()
            .flatten()
        {
            let id = installation["id"].as_u64().unwrap_or(0);
            for page in 1.. {
                let body = self.get(&format!(
                    "/user/installations/{id}/repositories?per_page=100&page={page}"
                ))?;
                let items = body["repositories"].as_array().cloned().unwrap_or_default();
                repos.extend(items.iter().map(repo));
                if items.len() < 100 {
                    break;
                }
            }
        }
        repos.sort_by_key(|r| r.full_name.to_lowercase());
        repos.dedup_by(|a, b| a.full_name == b.full_name);
        Ok(repos)
    }

    /// The 50 pull requests changed most recently, open or not.
    pub fn pulls(&self, repo: &str) -> Result<Vec<Pull>> {
        let body = self.get(&format!(
            "/repos/{repo}/pulls?state=all&sort=updated&direction=desc&per_page=50"
        ))?;
        Ok(body.as_array().into_iter().flatten().map(pull).collect())
    }

    pub fn pull_commits(&self, repo: &str, number: u64) -> Result<Vec<Commit>> {
        let body = self.get(&format!(
            "/repos/{repo}/pulls/{number}/commits?per_page=100"
        ))?;
        Ok(body.as_array().into_iter().flatten().map(commit).collect())
    }

    pub fn branches(&self, repo: &str) -> Result<Vec<Branch>> {
        let body = self.get(&format!("/repos/{repo}/branches?per_page=100"))?;
        Ok(body
            .as_array()
            .into_iter()
            .flatten()
            .map(|b| Branch {
                name: text(b, "name"),
                sha: text(&b["commit"], "sha"),
            })
            .collect())
    }

    /// Commits on a branch since a time (RFC 3339), newest first, at most 100.
    pub fn commits(&self, repo: &str, branch: &str, since: &str) -> Result<Vec<Commit>> {
        let body = self.get(&format!(
            "/repos/{repo}/commits?sha={}&since={}&per_page=100",
            encode(branch),
            encode(since)
        ))?;
        Ok(body.as_array().into_iter().flatten().map(commit).collect())
    }

    pub fn latest_release(&self, repo: &str) -> Result<Option<Release>> {
        match self.get(&format!("/repos/{repo}/releases/latest")) {
            Ok(body) => Ok(Some(Release {
                tag: text(&body, "tag_name"),
                name: text(&body, "name"),
                published_at: text(&body, "published_at"),
                url: text(&body, "html_url"),
            })),
            Err(Error::Web(e)) if e.contains("404") => Ok(None),
            Err(e) => Err(e),
        }
    }

    /// The pictures in a pull request's description (screenshots), downloaded now: GitHub's
    /// links to pictures in private repositories only work for a few minutes.
    pub fn pull_pictures(&self, repo: &str, number: u64) -> Result<Vec<Picture>> {
        let body = self.get_as(
            &format!("/repos/{repo}/pulls/{number}"),
            "application/vnd.github.full+json",
        )?;
        let html = body["body_html"].as_str().unwrap_or("");
        let mut pictures = Vec::new();
        for src in image_sources(html).into_iter().take(12) {
            if let Some(picture) = self.download(&src) {
                pictures.push(picture);
            }
        }
        Ok(pictures)
    }

    fn download(&self, url: &str) -> Option<Picture> {
        let response = self.agent.get(url).call().ok()?;
        let extension = match response.content_type() {
            "image/png" => "png",
            "image/jpeg" => "jpg",
            "image/gif" => "gif",
            "image/webp" => "webp",
            // Badges and icons (SVG) aren't screenshots.
            _ => return None,
        };
        let mut bytes = Vec::new();
        response
            .into_reader()
            .take(15 * 1024 * 1024)
            .read_to_end(&mut bytes)
            .ok()?;
        Some(Picture {
            extension: extension.to_string(),
            data: base64::engine::general_purpose::STANDARD.encode(bytes),
        })
    }

    fn get(&self, path: &str) -> Result<Value> {
        self.get_as(path, "application/vnd.github+json")
    }

    fn get_as(&self, path: &str, accept: &str) -> Result<Value> {
        let url = format!("{}{path}", self.endpoints.api);
        let key = format!("{accept} {url}");
        let mut request = self.request("GET", path, accept);
        let known = self.cache.lock().expect("github cache").get(&key).cloned();
        if let Some((etag, _)) = &known {
            request = request.set("If-None-Match", etag);
        }
        match request.call() {
            Ok(response) if response.status() == 304 => {
                Ok(known.map(|(_, body)| body).unwrap_or_default())
            }
            Ok(response) => {
                let etag = response.header("ETag").map(str::to_string);
                let body: Value = response.into_json().map_err(io)?;
                if let Some(etag) = etag {
                    self.cache
                        .lock()
                        .expect("github cache")
                        .insert(key, (etag, body.clone()));
                }
                Ok(body)
            }
            Err(ureq::Error::Status(304, _)) => Ok(known.map(|(_, body)| body).unwrap_or_default()),
            Err(error) => Err(failure(error, path)),
        }
    }

    /// A repository's README as HTML, or nothing when it has none.
    pub fn readme(&self, repo: &str) -> Result<String> {
        let path = format!("/repos/{repo}/readme");
        if !allowed("GET", &path) {
            return Err(Error::Web(format!("{repo} isn't a repository's name")));
        }
        match self
            .request("GET", &path, "application/vnd.github.html+json")
            .call()
        {
            Ok(response) => response.into_string().map_err(io),
            Err(ureq::Error::Status(404, _)) => Ok(String::new()),
            Err(error) => Err(failure(error, &path)),
        }
    }

    /// Reads or changes something in a repository, in GitHub's own words. Only what the
    /// GitHub page does is let through (see `allowed`). Texts come with their HTML.
    pub fn call(&self, method: &str, path: &str, body: Option<Value>) -> Result<Value> {
        const FULL: &str = "application/vnd.github.full+json";
        if !allowed(method, path) {
            return Err(Error::Web(format!("LifeHQ doesn't do {method} {path}")));
        }
        if method == "GET" {
            return self.get_as(path, FULL);
        }
        let request = self.request(method, path, FULL);
        let response = match body {
            Some(body) => request.send_json(body),
            None => request.call(),
        };
        match response {
            Ok(response) if response.status() == 204 => Ok(Value::Null),
            Ok(response) => response.into_json().map_err(io),
            Err(error) => Err(failure(error, path)),
        }
    }

    fn request(&self, method: &str, path: &str, accept: &str) -> ureq::Request {
        self.agent
            .request(method, &format!("{}{path}", self.endpoints.api))
            .set("Accept", accept)
            .set("Authorization", &format!("Bearer {}", self.token))
            .set("X-GitHub-Api-Version", "2022-11-28")
    }
}

/// What the app may ask of a repository: reading anything in it, and the few changes the
/// GitHub page has a button for.
fn allowed(method: &str, path: &str) -> bool {
    let (path, _) = path.split_once('?').unwrap_or((path, ""));
    let Some(rest) = path.strip_prefix("/repos/") else {
        return false;
    };
    let parts: Vec<&str> = rest.split('/').collect();
    let plain = |part: &&str| {
        !part.is_empty()
            && *part != "."
            && *part != ".."
            && part
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"-_.~%+".contains(&b))
    };
    if parts.len() < 2 || !parts.iter().all(plain) {
        return false;
    }
    let number = |part: &str| part.bytes().all(|b| b.is_ascii_digit());
    match (method, &parts[2..]) {
        ("GET", _) => true,
        ("POST", ["pulls" | "issues" | "releases"] | ["git", "refs"]) => true,
        ("POST", ["issues", n, "comments"]) => number(n),
        ("PUT", ["pulls", n, "merge"]) => number(n),
        ("PATCH", ["pulls" | "issues", n]) => number(n),
        ("DELETE", ["git", "refs", "heads", _, ..]) => true,
        _ => false,
    }
}

/// Why GitHub refused, in words that say what to do about it.
fn failure(error: ureq::Error, path: &str) -> Error {
    let (code, response) = match error {
        ureq::Error::Status(code, response) => (code, response),
        e => return Error::Web(format!("can't reach GitHub: {e}")),
    };
    // Every answer carries the limit's headers; only a used-up one says 0 left.
    let limited = response.header("x-ratelimit-remaining") == Some("0")
        || response.header("retry-after").is_some();
    let body: Value = response.into_json().unwrap_or_default();
    let mut message = text(&body, "message");
    for detail in body["errors"].as_array().into_iter().flatten() {
        let detail = detail["message"].as_str().or(detail.as_str());
        if let Some(detail) = detail {
            message = format!("{message}: {detail}");
        }
    }
    Error::Web(match code {
        401 => "GitHub refused the sign-in: sign in again in Settings → GitHub".into(),
        403 | 429 if limited => {
            "GitHub's hourly limit is used up: LifeHQ tries again later".into()
        }
        403 if message.contains("not accessible by integration") => {
            "Your GitHub App isn't allowed to do that yet: give it “Read and write” for it in its permissions, then accept them on GitHub".into()
        }
        403 => format!("GitHub said no: {message}"),
        405 | 409 | 422 if !message.is_empty() => format!("GitHub said no: {message}"),
        _ => format!("GitHub answered {code} for {path}"),
    })
}

impl Tokens {
    /// Whether the access token is (nearly) out and should be refreshed first.
    pub fn stale(&self) -> bool {
        self.expires_at != 0 && now() + 120 >= self.expires_at
    }
}

fn repo(v: &Value) -> Repo {
    Repo {
        full_name: text(v, "full_name"),
        name: text(v, "name"),
        description: text(v, "description"),
        url: text(v, "html_url"),
        homepage: text(v, "homepage"),
        language: text(v, "language"),
        stars: v["stargazers_count"].as_u64().unwrap_or(0),
        forks: v["forks_count"].as_u64().unwrap_or(0),
        open_issues: v["open_issues_count"].as_u64().unwrap_or(0),
        private: v["private"].as_bool().unwrap_or(false),
        archived: v["archived"].as_bool().unwrap_or(false),
        default_branch: text(v, "default_branch"),
        pushed_at: text(v, "pushed_at"),
        topics: v["topics"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|t| t.as_str().map(str::to_string))
            .collect(),
    }
}

fn pull(v: &Value) -> Pull {
    Pull {
        number: v["number"].as_u64().unwrap_or(0),
        title: text(v, "title"),
        body: text(v, "body"),
        state: text(v, "state"),
        draft: v["draft"].as_bool().unwrap_or(false),
        merged_at: text(v, "merged_at"),
        closed_at: text(v, "closed_at"),
        updated_at: text(v, "updated_at"),
        created_at: text(v, "created_at"),
        url: text(v, "html_url"),
        branch: text(&v["head"], "ref"),
        author: text(&v["user"], "login"),
    }
}

fn commit(v: &Value) -> Commit {
    Commit {
        sha: text(v, "sha"),
        message: text(&v["commit"], "message"),
        date: text(&v["commit"]["author"], "date"),
        author: text(&v["commit"]["author"], "name"),
        url: text(v, "html_url"),
    }
}

/// The addresses of the pictures in rendered HTML (`<img src="…">`).
pub fn image_sources(html: &str) -> Vec<String> {
    let mut found = Vec::new();
    let mut rest = html;
    while let Some(at) = rest.find("<img") {
        rest = &rest[at + 4..];
        let tag_end = rest.find('>').unwrap_or(rest.len());
        let tag = &rest[..tag_end];
        if let Some(start) = tag.find("src=\"") {
            let value = &tag[start + 5..];
            if let Some(end) = value.find('"') {
                let src = value[..end].replace("&amp;", "&");
                if src.starts_with("https://") && !found.contains(&src) {
                    found.push(src);
                }
            }
        }
        rest = &rest[tag_end..];
    }
    found
}

fn text(value: &Value, key: &str) -> String {
    value[key].as_str().unwrap_or("").to_string()
}

fn io(error: std::io::Error) -> Error {
    Error::Web(format!("GitHub sent something odd: {error}"))
}

fn encode(value: &str) -> String {
    crate::google::encode(value)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{BufRead, BufReader, Write};
    use std::net::TcpListener;
    use std::sync::Arc;

    /// A stub GitHub: answers by the start of the request line, and records requests.
    fn stub(
        answers: Vec<(&'static str, u16, &'static str, &'static str)>,
    ) -> (Endpoints, Arc<Mutex<Vec<String>>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let log = Arc::new(Mutex::new(Vec::new()));
        let seen = log.clone();
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let mut reader = BufReader::new(stream.try_clone().unwrap());
                let mut first = String::new();
                reader.read_line(&mut first).unwrap();
                let mut head = first.clone();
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
                    head.push_str(&line);
                }
                let mut body = vec![0; length];
                reader.read_exact(&mut body).unwrap();
                head.push_str(&String::from_utf8_lossy(&body));
                let (status, kind, answer) = answers
                    .iter()
                    .find(|(start, ..)| {
                        first.starts_with(start)
                            && (!head.contains("If-None-Match") || *start != "GET /user ")
                    })
                    .map(|(_, s, k, a)| (*s, *k, *a))
                    .unwrap_or((404, "application/json", "{}"));
                seen.lock().unwrap().push(head);
                let mut stream = stream;
                let extra = if status == 200 {
                    "ETag: \"v1\"\r\n"
                } else {
                    ""
                };
                let _ = write!(stream, "HTTP/1.1 {status} X\r\nContent-Type: {kind}\r\n{extra}Content-Length: {}\r\nConnection: close\r\n\r\n{answer}", answer.len());
            }
        });
        (
            Endpoints {
                web: base.clone(),
                api: base,
            },
            log,
        )
    }

    #[test]
    fn signs_in_with_a_code() {
        let (endpoints, log) = stub(vec![
            (
                "POST /login/device/code",
                200,
                "application/json",
                r#"{"device_code":"D","user_code":"ABCD-1234","verification_uri":"https://github.com/login/device","expires_in":900,"interval":5}"#,
            ),
            (
                "POST /login/oauth/access_token",
                200,
                "application/json",
                r#"{"access_token":"ghu_1","expires_in":28800,"refresh_token":"ghr_1","refresh_token_expires_in":15897600}"#,
            ),
        ]);
        let code = start_sign_in(&endpoints, "Iv1.client").unwrap();
        assert_eq!(code.user_code, "ABCD-1234");
        let Poll::Done(tokens) = poll_sign_in(&endpoints, "Iv1.client", "D", 5).unwrap() else {
            panic!()
        };
        assert_eq!(
            (tokens.access.as_str(), tokens.refresh.as_str()),
            ("ghu_1", "ghr_1")
        );
        assert!(tokens.expires_at > now() + 28000 && !tokens.stale());
        let log = log.lock().unwrap();
        assert!(
            log[1].contains("grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code")
        );
        assert!(
            !log.iter().any(|r| r.contains("client_secret")),
            "no secret, ever"
        );
    }

    #[test]
    fn waits_and_slows_down_while_the_code_isnt_typed() {
        let (endpoints, _) = stub(vec![(
            "POST /login/oauth/access_token",
            200,
            "application/json",
            r#"{"error":"slow_down","interval":10}"#,
        )]);
        assert_eq!(
            poll_sign_in(&endpoints, "c", "D", 5).unwrap(),
            Poll::Waiting(10)
        );
        let (endpoints, _) = stub(vec![(
            "POST /login/oauth/access_token",
            200,
            "application/json",
            r#"{"error":"access_denied"}"#,
        )]);
        assert!(poll_sign_in(&endpoints, "c", "D", 5)
            .unwrap_err()
            .to_string()
            .contains("cancelled"));
        let (endpoints, _) = stub(vec![(
            "POST /login/device/code",
            200,
            "application/json",
            r#"{"error":"device_flow_disabled"}"#,
        )]);
        assert!(start_sign_in(&endpoints, "c")
            .unwrap_err()
            .to_string()
            .contains("Enable Device Flow"));
    }

    #[test]
    fn reads_repositories_pulls_and_commits() {
        let (endpoints, log) = stub(vec![
            (
                "GET /user/installations?",
                200,
                "application/json",
                r#"{"installations":[{"id":7}]}"#,
            ),
            (
                "GET /user/installations/7/repositories",
                200,
                "application/json",
                r#"{"repositories":[{"full_name":"me/LifeHQ","name":"LifeHQ","html_url":"https://github.com/me/LifeHQ","language":"TypeScript","stargazers_count":3,"private":false,"default_branch":"develop","topics":["tauri"]}]}"#,
            ),
            (
                "GET /repos/me/LifeHQ/pulls?",
                200,
                "application/json",
                r#"[{"number":42,"title":"Pets LIF-3","body":"Also LIF-5","state":"closed","draft":false,"merged_at":"2026-12-16T10:00:00Z","head":{"ref":"lif-3-pets"},"user":{"login":"me"},"html_url":"u"}]"#,
            ),
            (
                "GET /repos/me/LifeHQ/commits?sha=feature%2Fmap",
                200,
                "application/json",
                r#"[{"sha":"abc","html_url":"c","commit":{"message":"feat: map LIF-7","author":{"name":"Me","date":"2026-12-16T09:00:00Z"}}}]"#,
            ),
            (
                "GET /repos/me/LifeHQ/releases/latest",
                404,
                "application/json",
                r#"{"message":"Not Found"}"#,
            ),
        ]);
        let github = GitHub::new(endpoints, "ghu_1");
        let repos = github.repos().unwrap();
        assert_eq!(repos[0].full_name, "me/LifeHQ");
        assert_eq!(repos[0].topics, ["tauri"]);
        let pulls = github.pulls("me/LifeHQ").unwrap();
        assert_eq!(
            (pulls[0].number, pulls[0].branch.as_str()),
            (42, "lif-3-pets")
        );
        assert_eq!(pulls[0].merged_at, "2026-12-16T10:00:00Z");
        let commits = github
            .commits("me/LifeHQ", "feature/map", "2026-12-01T00:00:00Z")
            .unwrap();
        assert_eq!(commits[0].message, "feat: map LIF-7");
        assert_eq!(github.latest_release("me/LifeHQ").unwrap(), None);
        // The same request again sends the ETag it got.
        github.pulls("me/LifeHQ").unwrap();
        let log = log.lock().unwrap();
        assert!(log.iter().any(|r| r.contains("If-None-Match: \"v1\"")));
        assert!(log
            .iter()
            .all(|r| r.contains("Authorization: Bearer ghu_1") || r.starts_with("POST")));
    }

    #[test]
    fn finds_pictures_in_a_description() {
        let html = r#"<p>Before</p><img src="https://private-user-images.githubusercontent.com/1.png?jwt=a&amp;b=c" alt="x"><img alt="y" src="https://img.shields.io/badge.svg"><img src="https://private-user-images.githubusercontent.com/1.png?jwt=a&amp;b=c"><img src="data:image/png;base64,AAA">"#;
        assert_eq!(
            image_sources(html),
            [
                "https://private-user-images.githubusercontent.com/1.png?jwt=a&b=c",
                "https://img.shields.io/badge.svg"
            ]
        );
    }

    #[test]
    fn only_does_what_the_app_offers() {
        for (method, path) in [
            ("GET", "/repos/me/app/commits?sha=main&page=2"),
            ("GET", "/repos/me/app/compare/main...fix%2Fone"),
            ("POST", "/repos/me/app/pulls"),
            ("PUT", "/repos/me/app/pulls/4/merge"),
            ("PATCH", "/repos/me/app/issues/4"),
            ("DELETE", "/repos/me/app/git/refs/heads/fix/one"),
        ] {
            assert!(allowed(method, path), "{method} {path}");
        }
        for (method, path) in [
            ("GET", "/user"),
            ("GET", "/repos/me/../../user"),
            ("GET", "/repos/me"),
            ("DELETE", "/repos/me/app"),
            ("DELETE", "/repos/me/app/git/refs/tags/v1"),
            ("PATCH", "/repos/me/app"),
            ("PUT", "/repos/me/app/pulls/x/merge"),
            ("PUT", "/repos/me/app/collaborators/someone"),
        ] {
            assert!(!allowed(method, path), "{method} {path}");
        }
    }

    #[test]
    fn changes_things_and_says_why_not() {
        let (endpoints, log) = stub(vec![
            (
                "PUT /repos/me/app/pulls/4/merge",
                200,
                "application/json",
                r#"{"merged":true}"#,
            ),
            (
                "POST /repos/me/app/pulls ",
                422,
                "application/json",
                r#"{"message":"Validation Failed","errors":[{"message":"No commits between main and fix"}]}"#,
            ),
            (
                "POST /repos/me/app/releases ",
                403,
                "application/json",
                r#"{"message":"Resource not accessible by integration"}"#,
            ),
            (
                "GET /repos/me/app/readme ",
                200,
                "text/html",
                "<h1>App</h1>",
            ),
        ]);
        let github = GitHub::new(endpoints, "ghu_1");
        let merged = github
            .call(
                "PUT",
                "/repos/me/app/pulls/4/merge",
                Some(serde_json::json!({"merge_method": "squash"})),
            )
            .unwrap();
        assert_eq!(merged["merged"], true);
        assert!(log.lock().unwrap()[0].contains("squash"));
        let why = |path: &str| {
            github
                .call("POST", path, Some(serde_json::json!({})))
                .unwrap_err()
                .to_string()
        };
        assert!(why("/repos/me/app/pulls").contains("No commits between main and fix"));
        assert!(why("/repos/me/app/releases").contains("Read and write"));
        assert_eq!(github.readme("me/app").unwrap(), "<h1>App</h1>");
        assert_eq!(github.readme("me/none").unwrap(), "");
    }
}
