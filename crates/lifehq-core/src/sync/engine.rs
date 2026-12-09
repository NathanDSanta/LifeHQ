//! Keeps sync running in the background: listens for other devices, finds them, and
//! syncs with each one every so often, soon after you change something, or when asked.

use std::collections::{BTreeMap, HashSet};
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;

use serde::Serialize;
use tokio::net::{TcpListener, TcpStream, UdpSocket};
use tokio::sync::{mpsc, watch, Mutex};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;

use super::discovery::{self, Note, LAN_PORT};
use super::scan::{now_ms, State};
use super::session::{self, Me, Report};
use super::wire::{stream_halves, ws_halves, Halves};
use crate::crypto::Key;
use crate::server::{Server, ServerConfig};
use crate::{Error, Result};

#[derive(Clone, Debug)]
pub struct Options {
    pub root: PathBuf,
    pub key: Key,
    pub device: String,
    pub name: String,
    /// Port to listen on; the next free one is used if it is taken.
    pub port: u16,
    /// Announce and look for devices on the local network.
    pub lan: bool,
    pub server: Option<ServerConfig>,
    /// "host:port" addresses to try, e.g. a NetBird address.
    pub manual: Vec<String>,
    /// How often to sync when nothing else asks.
    pub interval: Duration,
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PeerStatus {
    pub device: String,
    pub name: String,
    /// How it was found: "lan", "server", "address" or "incoming".
    pub via: String,
    pub addrs: Vec<String>,
    pub last_seen: i64,
    pub last_sync: Option<i64>,
    /// How the last sync went through: "direct" or "relay".
    pub route: Option<String>,
    pub error: Option<String>,
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub running: bool,
    pub port: u16,
    pub syncing: bool,
    pub last_run: Option<i64>,
    pub error: Option<String>,
    pub peers: Vec<PeerStatus>,
    /// Conflict copies made recently, newest last.
    pub conflicts: Vec<String>,
}

pub enum Event {
    Status(Status),
    /// Files were written or deleted by sync; the app should reload them.
    Changed(Vec<String>),
}

pub type Listener = Arc<dyn Fn(Event) + Send + Sync>;

enum Command {
    Now,
    Changed,
}

/// A running sync. Dropping it does not stop it; call [`Engine::stop`].
pub struct Engine {
    commands: mpsc::UnboundedSender<Command>,
    stop: watch::Sender<bool>,
    shared: Arc<Shared>,
}

struct Shared {
    opts: Options,
    me: Me,
    state: Mutex<State>,
    peers: StdMutex<BTreeMap<String, PeerStatus>>,
    status: StdMutex<Status>,
    in_flight: StdMutex<HashSet<String>>,
    listener: Listener,
}

/// Devices not heard of for this long are no longer tried.
const FORGET_AFTER_MS: i64 = 15 * 60 * 1000;
const CONNECT: Duration = Duration::from_secs(3);
const SESSION_LIMIT: Duration = Duration::from_secs(30 * 60);

impl Engine {
    /// Starts everything on the current Tokio runtime.
    pub fn start(opts: Options, listener: Listener) -> Engine {
        let me = Me {
            root: opts.root.clone(),
            device: opts.device.clone(),
            name: opts.name.clone(),
        };
        let shared = Arc::new(Shared {
            state: Mutex::new(State::load(&opts.root)),
            me,
            opts,
            peers: StdMutex::new(BTreeMap::new()),
            status: StdMutex::new(Status {
                running: true,
                ..Status::default()
            }),
            in_flight: StdMutex::new(HashSet::new()),
            listener,
        });
        let (commands, inbox) = mpsc::unbounded_channel();
        let (stop, stopped) = watch::channel(false);
        tokio::spawn(listen(shared.clone(), stopped.clone()));
        if shared.opts.lan {
            tokio::spawn(listen_lan(shared.clone(), stopped.clone()));
        }
        tokio::spawn(rounds(shared.clone(), inbox, stopped));
        Engine {
            commands,
            stop,
            shared,
        }
    }

    /// Syncs with every device now.
    pub fn sync_now(&self) {
        let _ = self.commands.send(Command::Now);
    }

    /// Something changed in the vault; sync soon (a few changes in a row sync once).
    pub fn changed(&self) {
        let _ = self.commands.send(Command::Changed);
    }

    pub fn stop(&self) {
        let _ = self.stop.send(true);
        self.shared.update(|s| s.running = false);
    }

    pub fn status(&self) -> Status {
        self.shared.snapshot()
    }
}

impl Shared {
    fn snapshot(&self) -> Status {
        let mut status = self.status.lock().expect("status").clone();
        status.peers = self
            .peers
            .lock()
            .expect("peers")
            .values()
            .cloned()
            .collect();
        status.syncing = !self.in_flight.lock().expect("in flight").is_empty();
        status
    }

    fn update(&self, change: impl FnOnce(&mut Status)) {
        change(&mut self.status.lock().expect("status"));
        (self.listener)(Event::Status(self.snapshot()));
    }

    fn saw(&self, note: Note, via: &str) {
        if note.device == self.me.device {
            return;
        }
        let mut peers = self.peers.lock().expect("peers");
        let peer = peers.entry(note.device.clone()).or_default();
        peer.device = note.device;
        peer.name = note.name;
        // A device found on the LAN keeps saying so even if the server also lists it.
        if peer.via.is_empty() || via == "lan" || peer.via == "incoming" {
            peer.via = via.into();
        }
        for addr in note.addrs {
            if !peer.addrs.contains(&addr) {
                peer.addrs.push(addr);
            }
        }
        peer.last_seen = now_ms();
    }

    fn my_note(&self) -> Note {
        let port = self.status.lock().expect("status").port;
        Note {
            device: self.me.device.clone(),
            name: self.me.name.clone(),
            port,
            addrs: discovery::local_addrs(port),
        }
    }

    fn server(&self) -> Option<Server> {
        self.opts
            .server
            .as_ref()
            .filter(|c| c.is_set())
            .and_then(|c| Server::new(c).ok())
    }

    /// Runs one sync and records how it went.
    async fn session(
        self: &Arc<Self>,
        halves: Halves,
        expected: Option<&str>,
        route: &str,
    ) -> Result<Report> {
        let run = session::run(halves, &self.opts.key, &self.me, &self.state);
        let result = tokio::time::timeout(SESSION_LIMIT, run)
            .await
            .unwrap_or_else(|_| Err(Error::Sync("the sync took too long".into())));
        let now = now_ms();
        match &result {
            Ok(report) => {
                {
                    let mut peers = self.peers.lock().expect("peers");
                    let peer = peers.entry(report.peer.clone()).or_default();
                    peer.device = report.peer.clone();
                    peer.name = report.peer_name.clone();
                    if peer.via.is_empty() {
                        peer.via = "incoming".into();
                    }
                    peer.last_seen = now;
                    peer.last_sync = Some(now);
                    peer.route = Some(route.into());
                    peer.error = None;
                }
                if !report.changed.is_empty() {
                    (self.listener)(Event::Changed(report.changed.clone()));
                }
                let conflicts = report.conflicts.clone();
                self.update(|s| {
                    s.conflicts.extend(conflicts);
                    let excess = s.conflicts.len().saturating_sub(20);
                    s.conflicts.drain(..excess);
                    s.error = None;
                });
            }
            Err(error) => {
                if let Some(device) = expected {
                    if let Some(peer) = self.peers.lock().expect("peers").get_mut(device) {
                        peer.error = Some(error.to_string());
                    }
                }
                self.update(|_| {});
            }
        }
        result
    }
}

/// Accepts syncs started by other devices.
async fn listen(shared: Arc<Shared>, mut stopped: watch::Receiver<bool>) {
    let Some(listener) = bind(shared.opts.port).await else {
        shared.update(|s| s.error = Some("could not open a port for sync".into()));
        return;
    };
    let port = listener.local_addr().map_or(0, |a| a.port());
    shared.update(|s| s.port = port);
    loop {
        tokio::select! {
            accepted = listener.accept() => {
                let Ok((stream, _)) = accepted else { continue };
                let shared = shared.clone();
                tokio::spawn(async move {
                    let _ = shared.session(stream_halves(stream), None, "direct").await;
                });
            }
            _ = stopped.changed() => return,
        }
    }
}

/// The wanted port, or one of the next few, or any free port (port 0 means any).
async fn bind(port: u16) -> Option<TcpListener> {
    let tries = if port == 0 { 0 } else { 10 };
    let candidates = (0..tries).map(|i| port.saturating_add(i)).chain([0]);
    for candidate in candidates {
        if let Ok(listener) = TcpListener::bind(("0.0.0.0", candidate)).await {
            return Some(listener);
        }
    }
    None
}

/// Listens for other devices' broadcasts on the local network.
async fn listen_lan(shared: Arc<Shared>, mut stopped: watch::Receiver<bool>) {
    // Only one program per computer can hold the port; a second one just broadcasts.
    let Ok(socket) = UdpSocket::bind(("0.0.0.0", LAN_PORT)).await else {
        return;
    };
    let mut buffer = vec![0u8; 4096];
    loop {
        tokio::select! {
            received = socket.recv_from(&mut buffer) => {
                let Ok((n, from)) = received else { continue };
                if let Some(note) = discovery::read_lan_packet(&shared.opts.key, &buffer[..n], from) {
                    shared.saw(note, "lan");
                }
            }
            _ = stopped.changed() => return,
        }
    }
}

/// The main loop: a round every interval, right away when asked, and a few seconds after
/// changes (so typing a sentence syncs once, not per keystroke).
async fn rounds(
    shared: Arc<Shared>,
    mut inbox: mpsc::UnboundedReceiver<Command>,
    mut stopped: watch::Receiver<bool>,
) {
    let changed_soon = Arc::new(AtomicBool::new(false));
    tokio::time::sleep(Duration::from_millis(500)).await; // let the listener pick a port
    round(&shared, true).await;
    loop {
        let jitter = Duration::from_millis(rand::random::<u64>() % 5000);
        tokio::select! {
            _ = tokio::time::sleep(shared.opts.interval + jitter) => round(&shared, false).await,
            command = inbox.recv() => match command {
                Some(Command::Now) => round(&shared, true).await,
                Some(Command::Changed) => {
                    if !changed_soon.swap(true, Ordering::SeqCst) {
                        let (flag, shared) = (changed_soon.clone(), shared.clone());
                        tokio::spawn(async move {
                            tokio::time::sleep(Duration::from_secs(4)).await;
                            flag.store(false, Ordering::SeqCst);
                            round(&shared, true).await;
                        });
                    }
                }
                None => return,
            },
            _ = stopped.changed() => return,
        }
    }
}

/// Announces this device, looks for the others, and syncs with each one.
/// `eager`: sync even with devices synced a moment ago.
async fn round(shared: &Arc<Shared>, eager: bool) {
    let note = shared.my_note();
    if shared.opts.lan {
        announce_lan(&shared.opts.key, &note).await;
    }
    if let Some(server) = shared.server() {
        let key = shared.opts.key.clone();
        let device = shared.me.device.clone();
        let found = tokio::task::spawn_blocking(move || -> Result<Vec<Note>> {
            let group = discovery::group_id(&key);
            server.announce(&group, &device, &discovery::seal_note(&key, &note))?;
            Ok(server
                .peers(&group)?
                .into_iter()
                .filter_map(|(_, sealed)| discovery::open_note(&key, &sealed).ok())
                .collect())
        })
        .await
        .unwrap_or_else(|e| Err(Error::Sync(e.to_string())));
        match found {
            Ok(notes) => notes.into_iter().for_each(|n| shared.saw(n, "server")),
            Err(error) => shared.update(|s| s.error = Some(format!("server: {error}"))),
        }
    }

    let now = now_ms();
    let interval = shared.opts.interval.as_millis() as i64;
    let peers: Vec<PeerStatus> = shared
        .peers
        .lock()
        .expect("peers")
        .values()
        .filter(|p| now - p.last_seen < FORGET_AFTER_MS)
        .filter(|p| eager || p.last_sync.is_none_or(|t| now - t >= interval))
        .cloned()
        .collect();
    let mut tasks = Vec::new();
    for peer in peers {
        if !shared
            .in_flight
            .lock()
            .expect("in flight")
            .insert(peer.device.clone())
        {
            continue; // already syncing with it (or waiting at the relay)
        }
        let shared = shared.clone();
        tasks.push(tokio::spawn(async move {
            sync_with(&shared, &peer).await;
            shared
                .in_flight
                .lock()
                .expect("in flight")
                .remove(&peer.device);
        }));
    }
    // Addresses typed by hand: try each, unless it leads to a device just synced.
    for addr in shared.opts.manual.clone() {
        let shared = shared.clone();
        tasks.push(tokio::spawn(async move {
            if let Some(stream) = connect(&addr).await {
                let _ = shared.session(stream_halves(stream), None, "direct").await;
            }
        }));
    }
    shared.update(|_| {});
    for task in tasks {
        let _ = task.await;
    }
    shared.update(|s| s.last_run = Some(now_ms()));
}

async fn announce_lan(key: &Key, note: &Note) {
    let Ok(socket) = UdpSocket::bind(("0.0.0.0", 0)).await else {
        return;
    };
    if socket.set_broadcast(true).is_err() {
        return;
    }
    let packet = discovery::lan_packet(key, note);
    let _ = socket.send_to(&packet, ("255.255.255.255", LAN_PORT)).await;
}

/// Tries each known address directly, then the server's relay.
async fn sync_with(shared: &Arc<Shared>, peer: &PeerStatus) {
    for addr in &peer.addrs {
        if let Some(stream) = connect(addr).await {
            if shared
                .session(stream_halves(stream), Some(&peer.device), "direct")
                .await
                .is_ok()
            {
                return;
            }
        }
    }
    let Some(server) = shared.server() else {
        if let Some(p) = shared.peers.lock().expect("peers").get_mut(&peer.device) {
            p.error
                .get_or_insert_with(|| "can't reach it directly; a server would relay".into());
        }
        return;
    };
    let pair = discovery::pair_id(&shared.opts.key, &shared.me.device, &peer.device);
    let (url, token) = server.relay(&discovery::group_id(&shared.opts.key), &pair);
    match open_relay(&url, &token).await {
        Ok(halves) => {
            let _ = shared.session(halves, Some(&peer.device), "relay").await;
        }
        Err(error) => {
            if let Some(p) = shared.peers.lock().expect("peers").get_mut(&peer.device) {
                p.error = Some(error.to_string());
            }
        }
    }
}

async fn connect(addr: &str) -> Option<TcpStream> {
    let target: SocketAddr = match addr.parse() {
        Ok(target) => target,
        // A host name, like a NetBird DNS name: let Tokio look it up.
        Err(_) => tokio::net::lookup_host(addr).await.ok()?.next()?,
    };
    tokio::time::timeout(CONNECT, TcpStream::connect(target))
        .await
        .ok()?
        .ok()
}

async fn open_relay(url: &str, token: &str) -> Result<Halves> {
    let mut request = url
        .into_client_request()
        .map_err(|e| Error::Sync(format!("relay address: {e}")))?;
    let auth = format!("Bearer {token}")
        .parse()
        .map_err(|_| Error::Sync("the server token has characters that can't be sent".into()))?;
    request.headers_mut().insert("Authorization", auth);
    let (ws, _) = tokio::time::timeout(
        Duration::from_secs(10),
        tokio_tungstenite::connect_async(request),
    )
    .await
    .map_err(|_| Error::Sync("the relay did not answer".into()))?
    .map_err(|e| Error::Sync(format!("relay: {e}")))?;
    Ok(ws_halves(ws))
}
