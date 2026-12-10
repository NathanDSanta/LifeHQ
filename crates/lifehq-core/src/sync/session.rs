//! One sync between two devices.
//!
//! Both sides do the same: say hello, send their manifest, work out (with the same
//! rules) which files they need, ask for them, and send what the other asked for.
//! Sending and receiving run side by side, so two big transfers never block each other.

use std::collections::BTreeMap;
use std::fs;
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};

use sha2::{Digest, Sha256};
use tokio::sync::{mpsc, Mutex};

use super::plan::{conflict_name, plan, Action};
use super::scan::{not_synced, now_ms, scan, Known, State, Version};
use super::wire::{secure, Entry, Halves, Msg, SecureSink, SecureSource, PIECE, PROTOCOL};
use crate::crypto::Key;
use crate::{Error, Result};

/// This device, as the other side sees it.
#[derive(Clone, Debug)]
pub struct Me {
    pub root: PathBuf,
    pub device: String,
    pub name: String,
}

/// What a sync did, for the status line and to refresh the app.
#[derive(Clone, Debug, Default, serde::Serialize)]
pub struct Report {
    pub peer: String,
    pub peer_name: String,
    /// Files written or deleted here.
    pub changed: Vec<String>,
    pub conflicts: Vec<String>,
    pub sent: usize,
}

/// How long the other side may stay silent before we give up. Generous, because the
/// relay may keep us waiting for the other device for up to 90 seconds.
const IDLE: std::time::Duration = std::time::Duration::from_secs(120);

async fn next(rx: &mut SecureSource) -> Result<Option<Msg>> {
    tokio::time::timeout(IDLE, rx.recv())
        .await
        .map_err(|_| Error::Sync("the other device stopped answering".into()))?
}

/// Runs a whole sync over a fresh connection.
///
/// This device's state is only locked once the other side has said hello, so waiting
/// for a device never blocks other syncs, and two devices dialling each other at the
/// same moment can't wait on each other forever.
pub async fn run(halves: Halves, group: &Key, me: &Me, state: &Mutex<State>) -> Result<Report> {
    let (mut tx, mut rx) = secure(halves, group).await?;
    tx.send(&Msg::Hello {
        device: me.device.clone(),
        name: me.name.clone(),
        protocol: PROTOCOL,
    })
    .await?;
    let (peer, peer_name) = match next(&mut rx).await? {
        Some(Msg::Hello {
            device,
            name,
            protocol,
        }) if protocol == PROTOCOL => (device, name),
        Some(Msg::Hello { .. }) => {
            return Err(Error::Sync(
                "the other device runs a different LifeHQ version".into(),
            ))
        }
        _ => return Err(Error::Sync("the other device did not say hello".into())),
    };
    if peer == me.device {
        return Err(Error::Sync("connected to itself".into()));
    }
    let mut report = Report {
        peer: peer.clone(),
        peer_name,
        ..Report::default()
    };
    let mut state = state.lock().await;
    let state = &mut *state;

    scan(&me.root, state, now_ms())?;
    tx.send(&Msg::Manifest(entries(state))).await?;
    let theirs = match next(&mut rx).await? {
        Some(Msg::Manifest(list)) => list,
        _ => {
            return Err(Error::Sync(
                "the other device did not send its file list".into(),
            ))
        }
    };
    let theirs: BTreeMap<String, Version> = theirs
        .into_iter()
        .filter(|e| safe_path(&e.path))
        .map(|e| {
            (
                e.path,
                Version {
                    hash: e.hash,
                    time: e.time,
                    size: e.size,
                    deleted: e.deleted,
                },
            )
        })
        .collect();

    let mut wanted: BTreeMap<String, (Version, bool)> = BTreeMap::new();
    for action in plan(&state.files, &theirs) {
        apply_local(action, me, &peer, state, &theirs, &mut wanted, &mut report)?;
    }
    tx.send(&Msg::Want(wanted.keys().cloned().collect()))
        .await?;

    // From here on, sending runs in its own task so receiving never waits for it.
    let (queue, outbox) = mpsc::channel::<Msg>(8);
    let writer = tokio::spawn(write_all(tx, outbox));
    let snapshot = entries(state);
    let mut serving = None;
    let mut incoming: Option<Incoming> = None;
    loop {
        match next(&mut rx).await? {
            Some(Msg::Want(paths)) => {
                let root = me.root.clone();
                let list = snapshot.clone();
                let queue = queue.clone();
                serving = Some(tokio::spawn(async move {
                    serve(root, list, paths, queue).await
                }));
            }
            Some(Msg::FileStart(entry)) => incoming = Some(Incoming::start(&me.root, entry)?),
            Some(Msg::Piece(bytes)) => match incoming.as_mut() {
                Some(file) => file.write(&bytes)?,
                None => {
                    return Err(Error::Sync(
                        "got a piece of a file that never started".into(),
                    ))
                }
            },
            Some(Msg::FileEnd) => {
                if let Some(file) = incoming.take() {
                    let keep_ours = wanted.get(&file.entry.path).is_some_and(|(_, k)| *k);
                    if let Some(path) = file.finish(me, &peer, keep_ours, state, &mut report)? {
                        report.changed.push(path);
                    }
                }
            }
            Some(Msg::Missing(_)) => {}
            Some(Msg::Done) => break,
            Some(_) => {
                return Err(Error::Sync(
                    "the other device sent something out of turn".into(),
                ))
            }
            None => return Err(Error::Sync("the other device hung up".into())),
        }
    }
    let served = match serving {
        Some(task) => task.await.map_err(|e| Error::Sync(e.to_string()))??,
        None => {
            queue.send(Msg::Done).await.ok();
            Vec::new()
        }
    };
    drop(queue);
    let mut tx = writer.await.map_err(|e| Error::Sync(e.to_string()))??;
    tx.close().await;

    // Whatever they took from us is now agreed between us.
    for (path, hash) in served {
        if let Some(known) = state.files.get_mut(&path) {
            if known.version.hash == hash {
                known.base = hash;
            }
        }
        report.sent += 1;
    }
    state.save(&me.root)?;
    Ok(report)
}

fn entries(state: &State) -> Vec<Entry> {
    state
        .files
        .iter()
        .map(|(path, k)| Entry {
            path: path.clone(),
            hash: k.version.hash.clone(),
            time: k.version.time,
            size: k.version.size,
            deleted: k.version.deleted,
        })
        .collect()
}

/// Acts on what needs no file from the other side, and lists the files to ask for.
fn apply_local(
    action: Action,
    me: &Me,
    peer: &str,
    state: &mut State,
    theirs: &BTreeMap<String, Version>,
    wanted: &mut BTreeMap<String, (Version, bool)>,
    report: &mut Report,
) -> Result<()> {
    match action {
        Action::Fetch(path) => {
            wanted.insert(path.clone(), (theirs[&path].clone(), false));
        }
        Action::FetchKeepingOurs(path) => {
            wanted.insert(path.clone(), (theirs[&path].clone(), true));
        }
        Action::Delete(path) => {
            move_to_trash(&me.root, &path)?;
            state.files.insert(
                path.clone(),
                Known {
                    version: theirs[&path].clone(),
                    base: String::new(),
                    disk: (0, 0),
                },
            );
            report.changed.push(path);
        }
        Action::Revive(path) => {
            // Our edit beats their deletion: count it as newer so they take it back.
            let theirs_time = theirs[&path].time;
            if let Some(known) = state.files.get_mut(&path) {
                known.version.time = theirs_time + 1;
            }
            log::info!("kept {path}: edited here, deleted on {peer}");
        }
        Action::Agree(path) => {
            if let Some(known) = state.files.get_mut(&path) {
                known.base = known.version.hash.clone();
            }
        }
        Action::Forget(path) => {
            state.files.insert(
                path.clone(),
                Known {
                    version: theirs[&path].clone(),
                    base: String::new(),
                    disk: (0, 0),
                },
            );
        }
    }
    Ok(())
}

async fn write_all(mut tx: SecureSink, mut outbox: mpsc::Receiver<Msg>) -> Result<SecureSink> {
    while let Some(msg) = outbox.recv().await {
        tx.send(&msg).await?;
    }
    Ok(tx)
}

/// Sends each wanted file in pieces, then Done. Returns what was sent, with its hash.
async fn serve(
    root: PathBuf,
    ours: Vec<Entry>,
    paths: Vec<String>,
    queue: mpsc::Sender<Msg>,
) -> Result<Vec<(String, String)>> {
    let ours: BTreeMap<_, _> = ours.into_iter().map(|e| (e.path.clone(), e)).collect();
    let mut sent = Vec::new();
    let closed = |_| Error::Sync("the connection closed while sending".into());
    for path in paths {
        let Some(entry) = ours.get(&path).filter(|e| !e.deleted && safe_path(&e.path)) else {
            queue.send(Msg::Missing(path)).await.map_err(closed)?;
            continue;
        };
        let Ok(mut file) = fs::File::open(root.join(&path)) else {
            queue.send(Msg::Missing(path)).await.map_err(closed)?;
            continue;
        };
        queue
            .send(Msg::FileStart(entry.clone()))
            .await
            .map_err(closed)?;
        let mut buffer = vec![0u8; PIECE];
        loop {
            let n = file.read(&mut buffer)?;
            if n == 0 {
                break;
            }
            queue
                .send(Msg::Piece(buffer[..n].to_vec()))
                .await
                .map_err(closed)?;
        }
        queue.send(Msg::FileEnd).await.map_err(closed)?;
        sent.push((path, entry.hash.clone()));
    }
    queue.send(Msg::Done).await.map_err(closed)?;
    Ok(sent)
}

/// A file arriving, written to a temporary file first and checked against its hash.
struct Incoming {
    entry: Entry,
    temp: PathBuf,
    file: fs::File,
    hasher: Sha256,
    size: u64,
}

impl Incoming {
    fn start(root: &Path, entry: Entry) -> Result<Self> {
        if !safe_path(&entry.path) {
            return Err(Error::Sync(format!(
                "refused a file outside the vault: {}",
                entry.path
            )));
        }
        let dir = root.join(".lifehq/sync/incoming");
        fs::create_dir_all(&dir)?;
        let temp = dir.join(format!("{}.part", crate::crypto::random_id()));
        let file = fs::File::create(&temp)?;
        Ok(Self {
            entry,
            temp,
            file,
            hasher: Sha256::new(),
            size: 0,
        })
    }

    fn write(&mut self, bytes: &[u8]) -> Result<()> {
        self.hasher.update(bytes);
        self.size += bytes.len() as u64;
        self.file.write_all(bytes)?;
        Ok(())
    }

    /// Puts the file in place (keeping ours as a conflict copy if asked). Returns its path,
    /// or None if it arrived damaged or changed on the way (it is then fetched next time).
    fn finish(
        self,
        me: &Me,
        peer_name: &str,
        keep_ours: bool,
        state: &mut State,
        report: &mut Report,
    ) -> Result<Option<String>> {
        self.file.sync_all()?;
        drop(self.file);
        let hash = data_encoding::HEXLOWER.encode(&self.hasher.finalize());
        if hash != self.entry.hash {
            let _ = fs::remove_file(&self.temp);
            return Ok(None);
        }
        let path = self.entry.path.clone();
        let target = me.root.join(&path);
        if let Some(dir) = target.parent() {
            fs::create_dir_all(dir)?;
        }
        if keep_ours && target.exists() {
            let day = crate::backup::stamp(std::time::SystemTime::now())[..10].to_string();
            let copy = free_name(
                &me.root,
                &conflict_name(&path, &device_label(&me.name), &day),
            );
            fs::rename(&target, me.root.join(&copy))?;
            report.conflicts.push(copy.clone());
            report.changed.push(copy);
            log::info!("both {} and {peer_name} changed {path}; kept both", me.name);
        }
        if target.exists() {
            fs::remove_file(&target)?; // Windows won't rename over a file
        }
        fs::rename(&self.temp, &target)?;
        let meta = fs::metadata(&target)?;
        let modified = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map_or(0, |d| d.as_millis() as i64);
        state.files.insert(
            path.clone(),
            Known {
                version: Version {
                    hash: hash.clone(),
                    time: self.entry.time,
                    size: self.size,
                    deleted: false,
                },
                base: hash,
                disk: (meta.len(), modified),
            },
        );
        Ok(Some(path))
    }
}

/// A short, file-name-safe label for this device in conflict copies.
fn device_label(name: &str) -> String {
    let clean: String = name
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '-' {
                c
            } else {
                ' '
            }
        })
        .collect();
    let clean = clean.split_whitespace().collect::<Vec<_>>().join(" ");
    if clean.is_empty() {
        "other device".into()
    } else {
        clean
    }
}

/// The name itself if free, else "name 2", "name 3"… before the extension.
fn free_name(root: &Path, rel: &str) -> String {
    if !root.join(rel).exists() {
        return rel.to_string();
    }
    let (stem, ext) = match rel.rfind('.') {
        Some(dot) if dot > rel.rfind('/').map_or(0, |s| s + 1) => (&rel[..dot], &rel[dot..]),
        _ => (rel, ""),
    };
    (2..)
        .map(|n| format!("{stem} {n}{ext}"))
        .find(|candidate| !root.join(candidate).exists())
        .expect("some number is free")
}

/// Moves a file the other device deleted into .trash, where the app's Undo finds it too.
fn move_to_trash(root: &Path, rel: &str) -> Result<()> {
    let source = root.join(rel);
    if !source.exists() {
        return Ok(());
    }
    let target = free_name(root, &format!(".trash/{rel}"));
    let target = root.join(target);
    if let Some(dir) = target.parent() {
        fs::create_dir_all(dir)?;
    }
    fs::rename(source, target)?;
    Ok(())
}

/// A path the other device may write: relative, inside the vault, and one we sync.
pub fn safe_path(rel: &str) -> bool {
    !rel.is_empty()
        && !rel.contains('\\')
        && !rel.contains(':')
        && Path::new(rel)
            .components()
            .all(|c| matches!(c, Component::Normal(_)))
        && !not_synced(rel)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_vault_paths_are_safe() {
        assert!(safe_path("Diary/2026/a.md"));
        assert!(safe_path(".lifehq/settings.json"));
        assert!(!safe_path("../outside.md"));
        assert!(!safe_path("/etc/passwd"));
        assert!(!safe_path("C:\\Windows\\x"));
        assert!(!safe_path(".lifehq/sync/state.json"));
        assert!(!safe_path(".trash/a.md"));
        assert!(!safe_path(""));
    }

    #[test]
    fn finds_free_names() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("a (conflict pc d).md"), "").unwrap();
        assert_eq!(
            free_name(dir.path(), "a (conflict pc d).md"),
            "a (conflict pc d) 2.md"
        );
        assert_eq!(free_name(dir.path(), "b.md"), "b.md");
        assert_eq!(device_label("Alyosha's laptop!"), "Alyosha s laptop");
    }
}
