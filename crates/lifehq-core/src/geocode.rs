//! Address search for places, through OpenStreetMap's Nominatim.
//!
//! The public server's usage policy (https://operations.osmfoundation.org/policies/nominatim/)
//! asks for: at most one request a second from the whole app, a User-Agent that names the
//! app, caching, no search-as-you-type, and the OpenStreetMap credit next to the results.
//! So searches run only when you press Enter, go through one throttle, and are remembered.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

use crate::{Error, Result};

const PUBLIC: &str = "https://nominatim.openstreetmap.org";

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Hit {
    /// A short name ("Universitat de Girona"), or the start of the address.
    pub name: String,
    /// The full address as one line.
    pub address: String,
    pub lat: f64,
    pub lng: f64,
    /// OpenStreetMap's kind of place ("university", "restaurant", "house"…).
    pub kind: String,
}

#[derive(Deserialize)]
struct Raw {
    #[serde(default)]
    name: String,
    display_name: String,
    lat: String,
    lon: String,
    #[serde(default, rename = "type")]
    kind: String,
}

impl Raw {
    fn hit(self) -> Option<Hit> {
        let lat = self.lat.parse().ok()?;
        let lng = self.lon.parse().ok()?;
        let name = if self.name.is_empty() {
            self.display_name
                .split(',')
                .next()
                .unwrap_or("")
                .trim()
                .to_string()
        } else {
            self.name
        };
        Some(Hit {
            name,
            address: self.display_name,
            lat,
            lng,
            kind: self.kind,
        })
    }
}

pub struct Geocoder {
    base: String,
    agent: ureq::Agent,
    gap: Duration,
    last: Mutex<Option<Instant>>,
    cache: Mutex<HashMap<String, Vec<Hit>>>,
}

impl Geocoder {
    /// The public OpenStreetMap server, named by `user_agent` ("LifeHQ/0.2 (+repo URL)").
    pub fn public(user_agent: &str) -> Self {
        Self::new(PUBLIC, user_agent, Duration::from_millis(1100))
    }

    pub fn new(base: &str, user_agent: &str, gap: Duration) -> Self {
        // A proxy from the environment is used for the internet, never for this computer.
        let local = base.starts_with("http://127.0.0.1") || base.starts_with("http://localhost");
        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(15))
            .user_agent(user_agent)
            .try_proxy_from_env(!local)
            .build();
        Self {
            base: base.trim_end_matches('/').to_string(),
            agent,
            gap,
            last: Mutex::new(None),
            cache: Mutex::new(HashMap::new()),
        }
    }

    /// Up to five matches for an address or a place name, in `language` ("ca,es,en").
    pub fn search(&self, query: &str, language: &str) -> Result<Vec<Hit>> {
        let query = query.trim();
        if query.is_empty() {
            return Ok(vec![]);
        }
        let key = format!("s|{language}|{}", query.to_lowercase());
        self.cached(&key, || {
            let raw: Vec<Raw> = self.get(
                "/search",
                &[("q", query), ("format", "jsonv2"), ("limit", "5")],
                language,
            )?;
            Ok(raw.into_iter().filter_map(Raw::hit).collect())
        })
    }

    /// The address at a spot on the map, if it has one.
    pub fn reverse(&self, lat: f64, lng: f64, language: &str) -> Result<Option<Hit>> {
        let (lat, lng) = (format!("{lat:.6}"), format!("{lng:.6}"));
        let key = format!("r|{language}|{lat},{lng}");
        let hits = self.cached(&key, || {
            let value: serde_json::Value = self.get(
                "/reverse",
                &[
                    ("lat", &lat),
                    ("lon", &lng),
                    ("format", "jsonv2"),
                    ("zoom", "18"),
                ],
                language,
            )?;
            // "Unable to geocode" comes back as {"error": …}, not as an HTTP error.
            Ok(serde_json::from_value::<Raw>(value)
                .ok()
                .and_then(Raw::hit)
                .into_iter()
                .collect())
        })?;
        Ok(hits.into_iter().next())
    }

    fn cached(&self, key: &str, fetch: impl FnOnce() -> Result<Vec<Hit>>) -> Result<Vec<Hit>> {
        if let Some(hits) = self.cache.lock().expect("geocode cache").get(key) {
            return Ok(hits.clone());
        }
        let hits = fetch()?;
        self.cache
            .lock()
            .expect("geocode cache")
            .insert(key.to_string(), hits.clone());
        Ok(hits)
    }

    fn get<T: for<'de> Deserialize<'de>>(
        &self,
        path: &str,
        query: &[(&str, &str)],
        language: &str,
    ) -> Result<T> {
        self.wait_turn();
        let mut request = self
            .agent
            .get(&format!("{}{path}", self.base))
            .set("Accept-Language", language);
        for (key, value) in query {
            request = request.query(key, value);
        }
        let response = request.call().map_err(|e| match e {
            ureq::Error::Status(429, _) => {
                Error::Web("the address search is busy: try again in a minute".into())
            }
            ureq::Error::Status(code, _) => {
                Error::Web(format!("the address search answered {code}"))
            }
            other => Error::Web(format!("can't reach the address search: {other}")),
        })?;
        response
            .into_json()
            .map_err(|e| Error::Web(format!("the address search sent something odd: {e}")))
    }

    /// One request at a time, at least `gap` apart, for the whole app.
    fn wait_turn(&self) {
        let mut last = self.last.lock().expect("geocode throttle");
        if let Some(at) = *last {
            let since = at.elapsed();
            if since < self.gap {
                std::thread::sleep(self.gap - since);
            }
        }
        *last = Some(Instant::now());
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{BufRead, BufReader, Write};
    use std::net::TcpListener;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    /// A tiny server that answers every request with `body` and counts the requests.
    fn serve(body: &'static str) -> (String, Arc<AtomicUsize>, Arc<Mutex<Vec<String>>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let count = Arc::new(AtomicUsize::new(0));
        let heads = Arc::new(Mutex::new(Vec::new()));
        let (c, h) = (count.clone(), heads.clone());
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let mut reader = BufReader::new(stream.try_clone().unwrap());
                let mut head = String::new();
                loop {
                    let mut line = String::new();
                    if reader.read_line(&mut line).unwrap_or(0) == 0 || line == "\r\n" {
                        break;
                    }
                    head.push_str(&line);
                }
                c.fetch_add(1, Ordering::SeqCst);
                h.lock().unwrap().push(head);
                let mut stream = stream;
                let _ = write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                );
            }
        });
        (base, count, heads)
    }

    const RESULTS: &str = r#"[{"name":"Universitat de Girona","display_name":"Universitat de Girona, Plaça Sant Domènec, Girona, Catalunya, España","lat":"41.98587","lon":"2.82516","type":"university"},{"name":"","display_name":"Carrer Nou 1, Girona","lat":"41.98","lon":"2.82","type":"house"},{"name":"broken","display_name":"x","lat":"north","lon":"2"}]"#;

    #[test]
    fn searches_names_itself_and_remembers() {
        let (base, count, heads) = serve(RESULTS);
        let geo = Geocoder::new(&base, "LifeHQ-test/1.0", Duration::from_millis(0));
        let hits = geo.search("uni girona", "ca,en").unwrap();
        assert_eq!(hits.len(), 2, "the one with a broken latitude is dropped");
        assert_eq!(hits[0].name, "Universitat de Girona");
        assert_eq!(hits[0].kind, "university");
        assert_eq!(hits[1].name, "Carrer Nou 1");
        assert!((hits[0].lat - 41.98587).abs() < 1e-9);
        // The same search again comes from the cache.
        geo.search("Uni Girona", "ca,en").unwrap();
        assert_eq!(count.load(Ordering::SeqCst), 1);
        let head = heads.lock().unwrap()[0].to_lowercase();
        assert!(head.contains("user-agent: lifehq-test/1.0"));
        assert!(head.contains("accept-language: ca,en"));
        assert!(head.contains("q=uni+girona") || head.contains("q=uni%20girona"));
        assert!(geo.search("   ", "en").unwrap().is_empty());
    }

    #[test]
    fn reverse_handles_unknown_spots() {
        let (base, _, _) = serve(r#"{"error":"Unable to geocode"}"#);
        let geo = Geocoder::new(&base, "LifeHQ-test/1.0", Duration::from_millis(0));
        assert_eq!(geo.reverse(0.0, 0.0, "en").unwrap(), None);
    }

    #[test]
    fn keeps_requests_a_gap_apart() {
        let (base, _, _) = serve("[]");
        let geo = Geocoder::new(&base, "LifeHQ-test/1.0", Duration::from_millis(300));
        let start = Instant::now();
        geo.search("a", "en").unwrap();
        geo.search("b", "en").unwrap();
        geo.search("c", "en").unwrap();
        assert!(start.elapsed() >= Duration::from_millis(600));
    }
}
