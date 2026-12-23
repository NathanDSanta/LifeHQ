//! What this device has: every synced file with a content hash and a version time.
//!
//! The version time is when the content last changed. It is kept in this device's sync
//! state, not taken from the file system each time, so a file received from another device
//! keeps that device's time, and only a real local edit makes it newer.

use std::collections::BTreeMap;
use std::fs;
use std::io::Read;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::Result;

/// One file's version, as two devices compare it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Version {
    /// SHA-256 of the content in hex; empty for a deleted file.
    pub hash: String,
    /// Milliseconds since 1970 when this content (or the deletion) happened.
    pub time: i64,
    pub size: u64,
    pub deleted: bool,
}

/// A device's whole vault: path (with `/`) to version.
pub type Manifest = BTreeMap<String, Version>;

/// What this device remembers between syncs, in `.lifehq/sync/state.json`.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct State {
    pub files: BTreeMap<String, Known>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Known {
    pub version: Version,
    /// The hash last agreed with another device. A file whose hash differs from it was
    /// changed here since; if the other side changed it too, that is a conflict.
    #[serde(default)]
    pub base: String,
    /// Size and modified time on disk when last hashed, to skip hashing unchanged files.
    #[serde(default)]
    pub disk: (u64, i64),
}

pub const STATE_PATH: &str = ".lifehq/sync/state.json";
/// Tombstones of deleted files are forgotten after this long.
const TOMBSTONE_MS: i64 = 90 * 24 * 3600 * 1000;
/// File times are coarse (a few ms on Linux, 2 s on FAT): a file written this recently
/// could change again without its size or time changing, so it is hashed again next time.
const RACY_MS: i64 = 2_000;

/// The size and time remembered to skip hashing; a recent file is never skipped.
fn disk_mark(size: u64, time: i64) -> (u64, i64) {
    if now_ms() - time < RACY_MS {
        (size, -1)
    } else {
        (size, time)
    }
}

impl State {
    pub fn load(root: &Path) -> State {
        fs::read_to_string(root.join(STATE_PATH))
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, root: &Path) -> Result<()> {
        let path = root.join(STATE_PATH);
        fs::create_dir_all(path.parent().expect("state has a folder"))?;
        let temp = path.with_extension("json.part");
        fs::write(&temp, serde_json::to_vec(self).expect("state serializes"))?;
        fs::rename(temp, path)?;
        Ok(())
    }

    pub fn manifest(&self) -> Manifest {
        self.files
            .iter()
            .map(|(path, known)| (path.clone(), known.version.clone()))
            .collect()
    }
}

/// Paths that are never synced: the trash, Git, this device's own bookkeeping, its open
/// tabs, other hidden folders, and half-written files.
pub fn not_synced(rel: &str) -> bool {
    let first = rel.split('/').next().unwrap_or("");
    let hidden_folder =
        first.starts_with('.') && rel.contains('/') && first != ".lifehq" && first != ".obsidian";
    hidden_folder
        || crate::backup::skipped(rel)
        || rel == ".lifehq/workspace.json"
        // Each computer keeps its own plan (see the planner): merging two plans makes no sense.
        || rel == ".lifehq/plan.json"
        || rel == ".lifehq/timer.json"
        || rel == ".lifehq/instagram.json"
        // What LifeHQ last read from GitHub: each computer keeps its own copy.
        || rel == ".lifehq/github.json"
        || rel.starts_with(".obsidian/workspace")
        || rel
            .split('/')
            .any(|part| part == ".DS_Store" || part == "Thumbs.db")
}

pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

/// Looks at the vault and brings the state up to date: new and edited files get a new
/// version, removed ones become tombstones. Returns true if anything changed.
pub fn scan(root: &Path, state: &mut State, now: i64) -> Result<bool> {
    let mut seen = BTreeMap::new();
    walk(root, "", &mut |rel, meta| {
        seen.insert(rel.to_string(), meta);
    })?;
    let mut changed = false;
    for (rel, (size, disk_time)) in &seen {
        let old = state.files.get(rel);
        let unchanged_on_disk =
            old.is_some_and(|k| !k.version.deleted && k.disk == (*size, *disk_time));
        if unchanged_on_disk {
            continue;
        }
        let hash = hash_file(&root.join(rel))?;
        let known = match old {
            // Touched but the same content: keep its version.
            Some(k) if !k.version.deleted && k.version.hash == hash => Known {
                disk: disk_mark(*size, *disk_time),
                ..k.clone()
            },
            _ => {
                changed = true;
                // Newer than whatever it replaces, even if this computer's clock is behind.
                let floor = old.map_or(0, |k| k.version.time + 1);
                Known {
                    version: Version {
                        hash,
                        time: (*disk_time).max(floor),
                        size: *size,
                        deleted: false,
                    },
                    base: old.map(|k| k.base.clone()).unwrap_or_default(),
                    disk: disk_mark(*size, *disk_time),
                }
            }
        };
        state.files.insert(rel.clone(), known);
    }
    for (rel, known) in state.files.iter_mut() {
        if !known.version.deleted && !seen.contains_key(rel) {
            changed = true;
            known.version = Version {
                hash: String::new(),
                time: now.max(known.version.time + 1),
                size: 0,
                deleted: true,
            };
            known.disk = (0, 0);
        }
    }
    state
        .files
        .retain(|_, k| !(k.version.deleted && now - k.version.time > TOMBSTONE_MS));
    Ok(changed)
}

/// Calls `found` with every synced file's path, size and modified time (ms).
fn walk(root: &Path, rel: &str, found: &mut dyn FnMut(&str, (u64, i64))) -> Result<()> {
    let dir = if rel.is_empty() {
        root.to_path_buf()
    } else {
        root.join(rel)
    };
    let Ok(entries) = fs::read_dir(&dir) else {
        return Ok(());
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let child = if rel.is_empty() {
            name
        } else {
            format!("{rel}/{name}")
        };
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_symlink() || (kind.is_file() && not_synced(&child)) {
            continue;
        }
        if kind.is_dir() {
            if !not_synced(&format!("{child}/x")) {
                walk(root, &child, found)?;
            }
        } else if kind.is_file() {
            let Ok(meta) = entry.metadata() else { continue };
            let modified = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map_or(0, |d| d.as_millis() as i64);
            found(&child, (meta.len(), modified));
        }
    }
    Ok(())
}

pub fn hash_file(path: &Path) -> Result<String> {
    let mut file = fs::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buffer = vec![0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buffer)?;
        if n == 0 {
            break;
        }
        hasher.update(&buffer[..n]);
    }
    Ok(data_encoding::HEXLOWER.encode(&hasher.finalize()))
}

pub fn hash_bytes(bytes: &[u8]) -> String {
    data_encoding::HEXLOWER.encode(&Sha256::digest(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn records_new_edited_and_deleted_files() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::write(root.join("a.md"), "one").unwrap();
        fs::create_dir_all(root.join(".trash")).unwrap();
        fs::write(root.join(".trash/x.md"), "gone").unwrap();
        fs::create_dir_all(root.join(".lifehq")).unwrap();
        fs::write(root.join(".lifehq/workspace.json"), "{}").unwrap();
        fs::write(root.join(".lifehq/settings.json"), "{}").unwrap();

        let mut state = State::default();
        assert!(scan(root, &mut state, 1_000).unwrap());
        let paths: Vec<_> = state.files.keys().cloned().collect();
        assert_eq!(paths, [".lifehq/settings.json", "a.md"]);
        let first = state.files["a.md"].version.clone();
        assert_eq!(first.hash, hash_bytes(b"one"));

        // Nothing changed: nothing new.
        assert!(!scan(root, &mut state, 2_000).unwrap());

        fs::write(root.join("a.md"), "two").unwrap();
        assert!(scan(root, &mut state, 3_000).unwrap());
        let second = state.files["a.md"].version.clone();
        assert!(second.time > first.time);

        fs::remove_file(root.join("a.md")).unwrap();
        assert!(scan(root, &mut state, 4_000_000_000_000).unwrap());
        let gone = &state.files["a.md"].version;
        assert!(gone.deleted && gone.hash.is_empty());
    }

    #[test]
    fn keeps_the_version_of_a_touched_but_unchanged_file() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("a.md"), "same").unwrap();
        let mut state = State::default();
        scan(dir.path(), &mut state, 0).unwrap();
        let time = state.files["a.md"].version.time;
        state.files.get_mut("a.md").unwrap().disk = (0, 0); // as if touched
        assert!(!scan(dir.path(), &mut state, 0).unwrap());
        assert_eq!(state.files["a.md"].version.time, time);
    }

    #[test]
    fn knows_what_is_never_synced() {
        assert!(not_synced(".trash/a.md"));
        assert!(not_synced(".lifehq/plan.json"));
        assert!(not_synced(".lifehq/timer.json"));
        assert!(!not_synced(".lifehq/time.json"));
        assert!(not_synced(".lifehq/github.json"));
        assert!(not_synced(".git/config"));
        assert!(not_synced(".lifehq/sync/state.json"));
        assert!(not_synced(".lifehq/workspace.json"));
        assert!(not_synced(".obsidian/workspace.json"));
        assert!(not_synced("Notes/.DS_Store"));
        assert!(!not_synced(".lifehq/settings.json"));
        assert!(!not_synced(".obsidian/app.json"));
        assert!(!not_synced("Diary/2026/a.md"));
    }

    #[test]
    fn saves_and_loads_state() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("a.md"), "x").unwrap();
        let mut state = State::default();
        scan(dir.path(), &mut state, 0).unwrap();
        state.save(dir.path()).unwrap();
        assert_eq!(State::load(dir.path()).files, state.files);
    }
}
