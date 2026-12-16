//! Encrypted backups: the whole vault in one `.lhqbackup` file you can keep anywhere.
//!
//! Layout:
//!
//! ```text
//! "LHQBACK1" | header length (u32 LE) | header (JSON) | chunk | chunk | … | last chunk
//! chunk = length (u32 LE) | XChaCha20-Poly1305(1 MiB of a .tar.gz of the vault)
//! ```
//!
//! The header holds only what is needed to rebuild the key from your passphrase (salt and
//! Argon2id settings) and when it was made. Each chunk is bound to the header, its
//! position and whether it is the last one, so chunks can't be swapped, dropped or cut off.

use std::fs;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use base64::Engine;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use serde::{Deserialize, Serialize};

use crate::crypto::{passphrase_key, random_bytes, KdfParams, Key, NONCE_LEN, TAG_LEN};
use crate::{Error, Result};

pub const MAGIC: &[u8; 8] = b"LHQBACK1";
pub const EXTENSION: &str = "lhqbackup";
const CHUNK: usize = 1 << 20;
const MAX_HEADER: usize = 16 * 1024;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Header {
    pub version: u32,
    pub kdf: KdfParams,
    /// Base64 salt for Argon2id.
    pub salt: String,
    /// Seconds since 1970.
    pub created: u64,
}

/// The key a device keeps so it can make backups without asking for the passphrase.
/// It is the stretched key, not the passphrase itself.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct BackupKey {
    pub kdf: KdfParams,
    pub salt: String,
    pub key: String,
}

impl BackupKey {
    pub fn from_passphrase(passphrase: &str, kdf: KdfParams) -> Result<Self> {
        if passphrase.chars().count() < 8 {
            return Err(Error::Backup(
                "use a passphrase of at least 8 characters".into(),
            ));
        }
        let salt = random_bytes::<16>();
        let key = passphrase_key(passphrase, &salt, kdf)?;
        Ok(Self {
            kdf,
            salt: b64(&salt),
            key: b64(&key.0),
        })
    }

    fn key(&self) -> Result<Key> {
        let bytes = unb64(&self.key)?;
        let array: [u8; 32] = bytes
            .try_into()
            .map_err(|_| Error::Backup("the saved backup key is damaged".into()))?;
        Ok(Key(array))
    }

    /// True when this key opens backups made with `header` (same passphrase setup).
    pub fn matches(&self, header: &Header) -> bool {
        self.salt == header.salt && self.kdf == header.kdf
    }
}

/// How much went into (or came out of) a backup.
#[derive(Clone, Copy, Debug, Default, Serialize, PartialEq, Eq)]
pub struct Summary {
    pub files: u64,
    pub bytes: u64,
}

/// Paths (relative, with `/`) that never go into a backup: the trash, this device's
/// sync bookkeeping, Git data and half-written files.
pub fn skipped(rel: &str) -> bool {
    let first = rel.split('/').next().unwrap_or("");
    matches!(first, ".trash" | ".git")
        || rel.starts_with(".lifehq/sync")
        || rel.ends_with(".part")
        || rel.ends_with(".DS_Store")
        || rel.ends_with("Thumbs.db")
}

/// A file name for a backup made now: `2026-12-09T18-00-00Z.lhqbackup`.
pub fn file_name(now: SystemTime) -> String {
    format!("{}.{EXTENSION}", stamp(now))
}

/// UTC time as `YYYY-MM-DDTHH-MM-SSZ` (no colons, so it is a valid file name everywhere).
pub fn stamp(now: SystemTime) -> String {
    let secs = now.duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs());
    let (days, rem) = (secs / 86_400, secs % 86_400);
    let (y, m, d) = civil_from_days(days as i64);
    format!(
        "{y:04}-{m:02}-{d:02}T{:02}-{:02}-{:02}Z",
        rem / 3600,
        rem % 3600 / 60,
        rem % 60
    )
}

/// Days since 1970-01-01 to a calendar date (Howard Hinnant's algorithm).
fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    let y = yoe + era * 400 + i64::from(m <= 2);
    (y, m, d)
}

/// Writes an encrypted backup of the vault folder to `out`.
pub fn write_backup<W: Write>(vault: &Path, key: &BackupKey, out: W) -> Result<(W, Summary)> {
    let header = Header {
        version: 1,
        kdf: key.kdf,
        salt: key.salt.clone(),
        created: now_secs(),
    };
    let header_bytes = serde_json::to_vec(&header).expect("header serializes");
    let mut out = out;
    out.write_all(MAGIC)?;
    out.write_all(&(header_bytes.len() as u32).to_le_bytes())?;
    out.write_all(&header_bytes)?;

    let sealer = SealWriter::new(out, key.key()?.derive("backup data v1"), header_bytes);
    let mut tar = tar::Builder::new(GzEncoder::new(sealer, flate2::Compression::default()));
    let mut summary = Summary::default();
    add_folder(&mut tar, vault, "", &mut summary)?;
    let gz = tar.into_inner()?;
    let sealer = gz.finish()?;
    Ok((sealer.finish()?, summary))
}

/// Saves a backup to a file, writing to a temporary name first so a crash leaves no
/// half backup behind.
pub fn write_backup_file(vault: &Path, key: &BackupKey, target: &Path) -> Result<Summary> {
    if let Some(dir) = target.parent() {
        fs::create_dir_all(dir)?;
    }
    let temp = target.with_extension(format!("{EXTENSION}.part"));
    let file = io::BufWriter::new(fs::File::create(&temp)?);
    let result = write_backup(vault, key, file).and_then(|(file, summary)| {
        file.into_inner()
            .map_err(|e| Error::Io(e.into_error()))?
            .sync_all()?;
        Ok(summary)
    });
    match result {
        Ok(summary) => {
            fs::rename(&temp, target)?;
            Ok(summary)
        }
        Err(error) => {
            let _ = fs::remove_file(&temp);
            Err(error)
        }
    }
}

fn add_folder<W: Write>(
    tar: &mut tar::Builder<W>,
    root: &Path,
    rel: &str,
    summary: &mut Summary,
) -> Result<()> {
    let dir = if rel.is_empty() {
        root.to_path_buf()
    } else {
        root.join(rel)
    };
    let mut entries: Vec<_> = fs::read_dir(&dir)?.collect::<io::Result<_>>()?;
    entries.sort_by_key(|e| e.file_name());
    for entry in entries {
        let name = entry.file_name().to_string_lossy().into_owned();
        let child = if rel.is_empty() {
            name
        } else {
            format!("{rel}/{name}")
        };
        if skipped(&child) {
            continue;
        }
        let kind = entry.file_type()?;
        if kind.is_symlink() {
            continue; // never follow links out of the vault
        } else if kind.is_dir() {
            tar.append_dir(&child, entry.path())?;
            add_folder(tar, root, &child, summary)?;
        } else if kind.is_file() {
            let mut file = fs::File::open(entry.path())?;
            tar.append_file(&child, &mut file)?;
            summary.files += 1;
            summary.bytes += entry.metadata()?.len();
        }
    }
    Ok(())
}

/// Reads the header of a backup, to know which key opens it.
pub fn read_header<R: Read>(input: &mut R) -> Result<(Header, Vec<u8>)> {
    let mut magic = [0u8; 8];
    input
        .read_exact(&mut magic)
        .map_err(|_| Error::Backup("this is not a LifeHQ backup".into()))?;
    if &magic != MAGIC {
        return Err(Error::Backup("this is not a LifeHQ backup".into()));
    }
    let mut len = [0u8; 4];
    input.read_exact(&mut len)?;
    let len = u32::from_le_bytes(len) as usize;
    if len > MAX_HEADER {
        return Err(Error::Backup("the backup's header is damaged".into()));
    }
    let mut bytes = vec![0u8; len];
    input.read_exact(&mut bytes)?;
    let header: Header = serde_json::from_slice(&bytes)
        .map_err(|_| Error::Backup("the backup's header is damaged".into()))?;
    if header.version != 1 {
        return Err(Error::Backup(
            "this backup was made by a newer LifeHQ".into(),
        ));
    }
    Ok((header, bytes))
}

/// Which key opens a backup: the one this device keeps, or one from a passphrase.
pub enum Unlock<'a> {
    Saved(&'a BackupKey),
    Passphrase(&'a str),
}

/// Restores a backup into `target`, which must be empty or not exist yet.
/// Checks every chunk; a wrong passphrase or a damaged file stops it with an error.
pub fn restore_backup<R: Read>(input: R, unlock: Unlock, target: &Path) -> Result<Summary> {
    let mut input = input;
    let (header, header_bytes) = read_header(&mut input)?;
    let key = match unlock {
        Unlock::Saved(saved) if saved.matches(&header) => saved.key()?,
        Unlock::Saved(_) => {
            return Err(Error::Backup("needs-passphrase".into()));
        }
        Unlock::Passphrase(pass) => passphrase_key(pass, &unb64(&header.salt)?, header.kdf)?,
    };
    ensure_empty(target)?;
    fs::create_dir_all(target)?;
    let reader = OpenReader::new(input, key.derive("backup data v1"), header_bytes);
    let mut archive = tar::Archive::new(GzDecoder::new(reader));
    let mut summary = Summary::default();
    let result = (|| -> Result<()> {
        for entry in archive.entries()? {
            let mut entry = entry?;
            let kind = entry.header().entry_type();
            // Only plain files and folders: no links pointing out of the vault.
            if !(kind.is_file() || kind.is_dir()) {
                continue;
            }
            let size = entry.header().size()?;
            if entry.unpack_in(target)? && kind.is_file() {
                summary.files += 1;
                summary.bytes += size;
            }
        }
        Ok(())
    })();
    if let Err(error) = result {
        // Don't leave a half-restored vault that looks complete.
        let _ = fs::remove_dir_all(target);
        return Err(match error {
            Error::Io(e) if e.kind() == io::ErrorKind::InvalidData => {
                Error::Backup("wrong passphrase, or the backup is damaged".into())
            }
            other => other,
        });
    }
    Ok(summary)
}

fn ensure_empty(target: &Path) -> Result<()> {
    if target.exists() && fs::read_dir(target)?.next().is_some() {
        return Err(Error::Backup(format!(
            "{} is not empty; restore into a new folder",
            target.display()
        )));
    }
    Ok(())
}

/// The backups in a folder, newest first.
pub fn list_folder(dir: &Path) -> Vec<(PathBuf, u64, u64)> {
    let mut found: Vec<_> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.path().extension().is_some_and(|x| x == EXTENSION))
        .filter_map(|e| {
            let meta = e.metadata().ok()?;
            let modified = meta
                .modified()
                .ok()?
                .duration_since(UNIX_EPOCH)
                .ok()?
                .as_secs();
            Some((e.path(), meta.len(), modified))
        })
        .collect();
    found.sort_by(|a, b| b.2.cmp(&a.2).then(b.0.cmp(&a.0)));
    found
}

/// Deletes all but the newest `keep` backups in a folder (0 keeps everything).
pub fn prune_folder(dir: &Path, keep: usize) -> Result<usize> {
    if keep == 0 {
        return Ok(0);
    }
    let mut removed = 0;
    for (path, _, _) in list_folder(dir).into_iter().skip(keep) {
        fs::remove_file(path)?;
        removed += 1;
    }
    Ok(removed)
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
}

fn b64(bytes: &[u8]) -> String {
    base64::engine::general_purpose::STANDARD.encode(bytes)
}

fn unb64(text: &str) -> Result<Vec<u8>> {
    base64::engine::general_purpose::STANDARD
        .decode(text)
        .map_err(|_| Error::Backup("the backup's header is damaged".into()))
}

/// The additional data each chunk is bound to.
fn chunk_aad(header: &[u8], index: u64, last: bool) -> Vec<u8> {
    let mut aad = header.to_vec();
    aad.extend_from_slice(&index.to_le_bytes());
    aad.push(u8::from(last));
    aad
}

/// Cuts what is written into 1 MiB chunks and seals each one.
struct SealWriter<W: Write> {
    out: W,
    key: Key,
    header: Vec<u8>,
    buffer: Vec<u8>,
    index: u64,
}

impl<W: Write> SealWriter<W> {
    fn new(out: W, key: Key, header: Vec<u8>) -> Self {
        Self {
            out,
            key,
            header,
            buffer: Vec::with_capacity(CHUNK),
            index: 0,
        }
    }

    fn seal_chunk(&mut self, last: bool) -> io::Result<()> {
        let sealed = self
            .key
            .seal(&self.buffer, &chunk_aad(&self.header, self.index, last));
        self.out.write_all(&(sealed.len() as u32).to_le_bytes())?;
        self.out.write_all(&sealed)?;
        self.buffer.clear();
        self.index += 1;
        Ok(())
    }

    /// Seals what is left as the last chunk and hands back the output.
    fn finish(mut self) -> io::Result<W> {
        self.seal_chunk(true)?;
        self.out.flush()?;
        Ok(self.out)
    }
}

impl<W: Write> Write for SealWriter<W> {
    fn write(&mut self, data: &[u8]) -> io::Result<usize> {
        // A full chunk is only sealed once more data comes, so the true last chunk is
        // always the one sealed by finish().
        if self.buffer.len() == CHUNK {
            self.seal_chunk(false)?;
        }
        let take = data.len().min(CHUNK - self.buffer.len());
        self.buffer.extend_from_slice(&data[..take]);
        Ok(take)
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

/// Reads and checks sealed chunks, handing out the plain bytes.
struct OpenReader<R: Read> {
    input: R,
    key: Key,
    header: Vec<u8>,
    plain: Vec<u8>,
    at: usize,
    index: u64,
    done: bool,
}

impl<R: Read> OpenReader<R> {
    fn new(input: R, key: Key, header: Vec<u8>) -> Self {
        Self {
            input,
            key,
            header,
            plain: Vec::new(),
            at: 0,
            index: 0,
            done: false,
        }
    }

    fn next_chunk(&mut self) -> io::Result<()> {
        let bad = |why: &str| io::Error::new(io::ErrorKind::InvalidData, why.to_string());
        let mut len = [0u8; 4];
        if let Err(e) = self.input.read_exact(&mut len) {
            return Err(if e.kind() == io::ErrorKind::UnexpectedEof {
                bad("the backup is cut short")
            } else {
                e
            });
        }
        let len = u32::from_le_bytes(len) as usize;
        if len > CHUNK + NONCE_LEN + TAG_LEN {
            return Err(bad("the backup is damaged"));
        }
        let mut sealed = vec![0u8; len];
        self.input
            .read_exact(&mut sealed)
            .map_err(|_| bad("the backup is cut short"))?;
        let middle = chunk_aad(&self.header, self.index, false);
        let plain = match self.key.open(&sealed, &middle) {
            Ok(plain) => plain,
            Err(_) => {
                let plain = self
                    .key
                    .open(&sealed, &chunk_aad(&self.header, self.index, true))
                    .map_err(|_| bad("wrong passphrase, or the backup is damaged"))?;
                self.done = true;
                plain
            }
        };
        self.plain = plain;
        self.at = 0;
        self.index += 1;
        Ok(())
    }
}

impl<R: Read> Read for OpenReader<R> {
    fn read(&mut self, out: &mut [u8]) -> io::Result<usize> {
        while self.at == self.plain.len() {
            if self.done {
                return Ok(0);
            }
            self.next_chunk()?;
        }
        let n = out.len().min(self.plain.len() - self.at);
        out[..n].copy_from_slice(&self.plain[self.at..self.at + n]);
        self.at += n;
        Ok(n)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_vault() -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::create_dir_all(root.join("Diary/2026")).unwrap();
        fs::create_dir_all(root.join("Empty folder")).unwrap();
        fs::create_dir_all(root.join(".trash")).unwrap();
        fs::create_dir_all(root.join(".lifehq/sync")).unwrap();
        fs::write(root.join("Diary/2026/today.md"), "# Today\nDear diary").unwrap();
        fs::write(root.join("Welcome.md"), "hello").unwrap();
        fs::write(root.join(".lifehq/settings.json"), "{}").unwrap();
        fs::write(root.join(".lifehq/sync/state.json"), "device only").unwrap();
        fs::write(root.join(".trash/old.md"), "gone").unwrap();
        // More than one chunk, and not compressible.
        let noise: Vec<u8> = (0..(CHUNK * 2 + 123))
            .map(|i| (i * 7919 % 251) as u8)
            .collect();
        fs::write(root.join("big.bin"), &noise).unwrap();
        dir
    }

    fn key() -> BackupKey {
        BackupKey::from_passphrase("correct horse battery", KdfParams::for_tests()).unwrap()
    }

    #[test]
    fn round_trips_a_vault() {
        let vault = sample_vault();
        let key = key();
        let (bytes, made) = write_backup(vault.path(), &key, Vec::new()).unwrap();
        assert_eq!(made.files, 4);
        assert!(
            !bytes.windows(10).any(|w| w == b"Dear diary"),
            "content must be encrypted"
        );

        let target = tempfile::tempdir().unwrap();
        let out = target.path().join("restored");
        let got = restore_backup(
            &bytes[..],
            Unlock::Passphrase("correct horse battery"),
            &out,
        )
        .unwrap();
        assert_eq!(got, made);
        assert_eq!(
            fs::read_to_string(out.join("Diary/2026/today.md")).unwrap(),
            "# Today\nDear diary"
        );
        assert_eq!(
            fs::read(out.join("big.bin")).unwrap(),
            fs::read(vault.path().join("big.bin")).unwrap()
        );
        assert!(out.join("Empty folder").is_dir());
        assert!(out.join(".lifehq/settings.json").exists());
        assert!(!out.join(".trash").exists());
        assert!(!out.join(".lifehq/sync").exists());
    }

    #[test]
    fn the_saved_key_opens_its_own_backups_only() {
        let vault = sample_vault();
        let key = key();
        let (bytes, _) = write_backup(vault.path(), &key, Vec::new()).unwrap();
        let target = tempfile::tempdir().unwrap();
        restore_backup(&bytes[..], Unlock::Saved(&key), &target.path().join("a")).unwrap();
        let other =
            BackupKey::from_passphrase("correct horse battery", KdfParams::for_tests()).unwrap();
        let err = restore_backup(&bytes[..], Unlock::Saved(&other), &target.path().join("b"))
            .unwrap_err();
        assert_eq!(err.to_string(), "needs-passphrase");
    }

    #[test]
    fn refuses_wrong_passphrases_damage_and_cut_files() {
        let vault = sample_vault();
        let (bytes, _) = write_backup(vault.path(), &key(), Vec::new()).unwrap();
        let target = tempfile::tempdir().unwrap();
        let wrong = restore_backup(
            &bytes[..],
            Unlock::Passphrase("not it at all"),
            &target.path().join("w"),
        );
        assert!(wrong.is_err());
        assert!(
            !target.path().join("w").exists(),
            "nothing half-restored is left"
        );

        let mut damaged = bytes.clone();
        let middle = damaged.len() / 2;
        damaged[middle] ^= 0xff;
        assert!(restore_backup(
            &damaged[..],
            Unlock::Passphrase("correct horse battery"),
            &target.path().join("d")
        )
        .is_err());

        // Dropping the last chunk must be noticed, not taken as a smaller vault.
        let cut = &bytes[..bytes.len() - 200];
        assert!(restore_backup(
            cut,
            Unlock::Passphrase("correct horse battery"),
            &target.path().join("c")
        )
        .is_err());
        assert!(restore_backup(
            &b"not a backup"[..],
            Unlock::Passphrase("x"),
            &target.path().join("n")
        )
        .is_err());
    }

    #[test]
    fn will_not_restore_over_a_folder_with_things_in_it() {
        let vault = sample_vault();
        let (bytes, _) = write_backup(vault.path(), &key(), Vec::new()).unwrap();
        let busy = tempfile::tempdir().unwrap();
        fs::write(busy.path().join("mine.md"), "x").unwrap();
        assert!(restore_backup(
            &bytes[..],
            Unlock::Passphrase("correct horse battery"),
            busy.path()
        )
        .is_err());
        assert_eq!(
            fs::read_to_string(busy.path().join("mine.md")).unwrap(),
            "x"
        );
    }

    #[test]
    fn writes_files_and_keeps_the_newest() {
        let vault = sample_vault();
        let out = tempfile::tempdir().unwrap();
        let key = key();
        for name in [
            "2026-01-01T00-00-00Z",
            "2026-01-02T00-00-00Z",
            "2026-01-03T00-00-00Z",
        ] {
            let path = out.path().join(format!("{name}.{EXTENSION}"));
            write_backup_file(vault.path(), &key, &path).unwrap();
        }
        assert_eq!(list_folder(out.path()).len(), 3);
        assert_eq!(prune_folder(out.path(), 2).unwrap(), 1);
        assert_eq!(list_folder(out.path()).len(), 2);
        assert!(fs::read_dir(out.path()).unwrap().all(|e| !e
            .unwrap()
            .path()
            .to_string_lossy()
            .ends_with(".part")));
    }

    #[test]
    fn names_backups_by_utc_time() {
        let t = UNIX_EPOCH + std::time::Duration::from_secs(1_796_838_000);
        assert_eq!(stamp(t), "2026-12-09T17-40-00Z");
        assert_eq!(file_name(UNIX_EPOCH), "1970-01-01T00-00-00Z.lhqbackup");
    }

    #[test]
    fn short_passphrases_are_refused() {
        assert!(BackupKey::from_passphrase("short", KdfParams::for_tests()).is_err());
    }
}
