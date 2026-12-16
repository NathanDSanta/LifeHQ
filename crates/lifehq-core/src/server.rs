//! Talks to a LifeHQ server (see `server/` in the repository). Plain blocking HTTP, so
//! callers run it on a background thread. Everything sent is already encrypted.

use std::fs;
use std::io::{self, Read};
use std::path::Path;
use std::time::Duration;

use base64::Engine;
use serde::{Deserialize, Serialize};

use crate::{Error, Result};

/// Where the server is and the token it wants. Kept in this computer's settings, not the vault.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct ServerConfig {
    pub url: String,
    pub token: String,
}

impl ServerConfig {
    pub fn is_set(&self) -> bool {
        !self.url.trim().is_empty() && !self.token.trim().is_empty()
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct RemoteBackup {
    pub name: String,
    pub size: u64,
    pub created: u64,
}

/// A vault that has backups on the server.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct RemoteVault {
    pub vault: String,
    pub count: usize,
    pub latest: u64,
    pub bytes: u64,
}

pub struct Server {
    base: String,
    token: String,
    agent: ureq::Agent,
}

impl Server {
    pub fn new(config: &ServerConfig) -> Result<Self> {
        let base = config.url.trim().trim_end_matches('/').to_string();
        if !(base.starts_with("http://") || base.starts_with("https://")) {
            return Err(Error::Server(
                "the address must start with http:// or https://".into(),
            ));
        }
        if config.token.trim().is_empty() {
            return Err(Error::Server("the token is missing".into()));
        }
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(5))
            .timeout_read(Duration::from_secs(120))
            .timeout_write(Duration::from_secs(120))
            .try_proxy_from_env(true)
            .build();
        Ok(Self {
            base,
            token: config.token.trim().to_string(),
            agent,
        })
    }

    fn request(&self, method: &str, path: &str) -> ureq::Request {
        self.agent
            .request(method, &format!("{}{path}", self.base))
            .set("Authorization", &format!("Bearer {}", self.token))
    }

    /// Checks the address and the token; returns the server's version.
    pub fn check(&self) -> Result<String> {
        #[derive(Deserialize)]
        struct Health {
            version: String,
        }
        let health: Health = answer(self.agent.get(&format!("{}/health", self.base)).call())?
            .into_json()
            .map_err(|_| {
                Error::Server("that address does not answer like a LifeHQ server".into())
            })?;
        answer(self.request("GET", "/v1/ping").call())?;
        Ok(health.version)
    }

    /// Every vault with backups on the server, newest first.
    pub fn list_vaults(&self) -> Result<Vec<RemoteVault>> {
        answer(self.request("GET", "/v1/backups").call())?
            .into_json()
            .map_err(|e| Error::Server(e.to_string()))
    }

    pub fn list_backups(&self, vault: &str) -> Result<Vec<RemoteBackup>> {
        answer(self.request("GET", &format!("/v1/backups/{vault}")).call())?
            .into_json()
            .map_err(|e| Error::Server(e.to_string()))
    }

    pub fn upload(&self, vault: &str, name: &str, file: &Path) -> Result<()> {
        let size = fs::metadata(file)?.len();
        let reader = io::BufReader::new(fs::File::open(file)?);
        answer(
            self.request("PUT", &format!("/v1/backups/{vault}/{name}"))
                .set("Content-Type", "application/octet-stream")
                .set("Content-Length", &size.to_string())
                .send(reader),
        )?;
        Ok(())
    }

    /// Downloads to `to`, through a temporary file so a broken download leaves nothing behind.
    pub fn download(&self, vault: &str, name: &str, to: &Path) -> Result<()> {
        let response = answer(
            self.request("GET", &format!("/v1/backups/{vault}/{name}"))
                .call(),
        )?;
        let temp = to.with_extension("part");
        let result = (|| {
            let mut file = fs::File::create(&temp)?;
            io::copy(&mut response.into_reader(), &mut file)?;
            file.sync_all()?;
            fs::rename(&temp, to)
        })();
        if result.is_err() {
            let _ = fs::remove_file(&temp);
        }
        Ok(result?)
    }

    pub fn delete(&self, vault: &str, name: &str) -> Result<()> {
        answer(
            self.request("DELETE", &format!("/v1/backups/{vault}/{name}"))
                .call(),
        )?;
        Ok(())
    }

    /// Pins this device's (encrypted) note on the group's board.
    pub fn announce(&self, group: &str, device: &str, note: &[u8]) -> Result<()> {
        answer(
            self.request("PUT", &format!("/v1/groups/{group}/peers/{device}"))
                .timeout(Duration::from_secs(10))
                .send_bytes(note),
        )?;
        Ok(())
    }

    /// Every note on the group's board: (device, encrypted note).
    pub fn peers(&self, group: &str) -> Result<Vec<(String, Vec<u8>)>> {
        #[derive(Deserialize)]
        struct Note {
            device: String,
            blob: String,
        }
        let notes: Vec<Note> = answer(
            self.request("GET", &format!("/v1/groups/{group}/peers"))
                .timeout(Duration::from_secs(10))
                .call(),
        )?
        .into_json()
        .map_err(|e| Error::Server(e.to_string()))?;
        let b64 = base64::engine::general_purpose::STANDARD;
        Ok(notes
            .into_iter()
            .filter_map(|n| Some((n.device, b64.decode(n.blob).ok()?)))
            .collect())
    }

    /// The WebSocket address of a relay room, and the token to send with it.
    pub fn relay(&self, group: &str, pair: &str) -> (String, String) {
        let ws = if let Some(rest) = self.base.strip_prefix("https://") {
            format!("wss://{rest}")
        } else {
            format!("ws://{}", self.base.trim_start_matches("http://"))
        };
        (
            format!("{ws}/v1/groups/{group}/relay/{pair}"),
            self.token.clone(),
        )
    }
}

/// Turns HTTP failures into messages a person can act on.
fn answer(result: std::result::Result<ureq::Response, ureq::Error>) -> Result<ureq::Response> {
    match result {
        Ok(response) => Ok(response),
        Err(ureq::Error::Status(401, _)) => Err(Error::Server("the token is wrong".into())),
        Err(ureq::Error::Status(404, _)) => Err(Error::Server("not found".into())),
        Err(ureq::Error::Status(code, response)) => {
            let mut text = String::new();
            let _ = response.into_reader().take(300).read_to_string(&mut text);
            Err(Error::Server(format!("{code} {}", text.trim())))
        }
        Err(ureq::Error::Transport(t)) => Err(Error::Server(format!("can't reach it ({t})"))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checks_the_address_and_builds_relay_urls() {
        let bad = ServerConfig {
            url: "example.com".into(),
            token: "t".into(),
        };
        assert!(Server::new(&bad).is_err());
        let cfg = ServerConfig {
            url: "https://lhq.example.com/".into(),
            token: "secret".into(),
        };
        let server = Server::new(&cfg).unwrap();
        assert_eq!(
            server.relay("g", "p").0,
            "wss://lhq.example.com/v1/groups/g/relay/p"
        );
        let local = ServerConfig {
            url: "http://100.64.0.2:8787".into(),
            token: "s".into(),
        };
        assert_eq!(
            Server::new(&local).unwrap().relay("g", "p").0,
            "ws://100.64.0.2:8787/v1/groups/g/relay/p"
        );
    }
}
