//! Finding the other devices in a sync group.
//!
//! Every device describes itself in a small note (its id, name, and the addresses and
//! port it listens on). The note is sealed with a key from the pairing code, then:
//!
//! - broadcast on the local network every so often (UDP), and
//! - pinned on the server's board, if a server is set.
//!
//! Only devices with the same pairing code can read these notes. Addresses typed in by
//! hand are tried as well.

use std::net::{IpAddr, SocketAddr};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::crypto::Key;
use crate::{Error, Result};

/// The UDP port devices announce themselves on, in the local network.
pub const LAN_PORT: u16 = 47661;
/// The TCP port a device first tries to listen on for syncs.
pub const SYNC_PORT: u16 = 47660;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Note {
    pub device: String,
    pub name: String,
    pub port: u16,
    /// "ip:port" addresses this device can be reached on.
    pub addrs: Vec<String>,
}

/// The group's id on the server: a one-way fingerprint of the pairing key.
pub fn group_id(key: &Key) -> String {
    key.fingerprint("sync group id v1")
}

/// The relay room for two devices: the same for both, whoever asks.
pub fn pair_id(key: &Key, a: &str, b: &str) -> String {
    let (low, high) = if a < b { (a, b) } else { (b, a) };
    let mut hasher = Sha256::new();
    hasher.update(key.derive("sync pair v1").0);
    hasher.update(low.as_bytes());
    hasher.update([0]);
    hasher.update(high.as_bytes());
    data_encoding::HEXLOWER.encode(&hasher.finalize()[..16])
}

fn note_key(key: &Key) -> Key {
    key.derive("sync announce v1")
}

/// A short tag so devices can skip other groups' broadcasts without trying to decrypt them.
fn lan_tag(key: &Key) -> [u8; 8] {
    let digest = Sha256::digest(key.derive("sync lan tag v1").0);
    digest[..8].try_into().expect("8 bytes")
}

pub fn seal_note(key: &Key, note: &Note) -> Vec<u8> {
    note_key(key).seal(&serde_json::to_vec(note).expect("note serializes"), b"note")
}

pub fn open_note(key: &Key, sealed: &[u8]) -> Result<Note> {
    let plain = note_key(key).open(sealed, b"note")?;
    serde_json::from_slice(&plain).map_err(|_| Error::Sync("unreadable device note".into()))
}

pub fn lan_packet(key: &Key, note: &Note) -> Vec<u8> {
    [lan_tag(key).as_slice(), &seal_note(key, note)].concat()
}

/// Reads a broadcast from `from`. The sender's own address is added first, since it is
/// the one that surely works on this network.
pub fn read_lan_packet(key: &Key, packet: &[u8], from: SocketAddr) -> Option<Note> {
    let (tag, sealed) = packet.split_at_checked(8)?;
    if tag != lan_tag(key) {
        return None;
    }
    let mut note = open_note(key, sealed).ok()?;
    let seen = SocketAddr::new(from.ip(), note.port).to_string();
    note.addrs.retain(|a| a != &seen);
    note.addrs.insert(0, seen);
    Some(note)
}

/// This computer's addresses (LAN, NetBird, …) with the sync port, skipping loopback.
pub fn local_addrs(port: u16) -> Vec<String> {
    let Ok(interfaces) = if_addrs::get_if_addrs() else {
        return Vec::new();
    };
    let mut out: Vec<String> = interfaces
        .into_iter()
        .filter(|i| !i.is_loopback())
        .filter_map(|i| match i.ip() {
            IpAddr::V4(ip) if !ip.is_link_local() => Some(SocketAddr::new(IpAddr::V4(ip), port)),
            IpAddr::V6(ip) if ip.segments()[0] & 0xffc0 != 0xfe80 => {
                Some(SocketAddr::new(IpAddr::V6(ip), port))
            }
            _ => None,
        })
        .map(|a| a.to_string())
        .collect();
    out.sort();
    out.dedup();
    out
}

/// A name for this computer, for the device list and conflict copies.
pub fn default_device_name() -> String {
    let from_env = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .ok();
    let from_file = || std::fs::read_to_string("/etc/hostname").ok();
    from_env
        .or_else(from_file)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "This computer".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn note() -> Note {
        Note {
            device: "d1".into(),
            name: "Laptop".into(),
            port: 47660,
            addrs: vec!["100.64.0.5:47660".into()],
        }
    }

    #[test]
    fn notes_open_only_with_the_same_key() {
        let key = Key::random();
        let sealed = seal_note(&key, &note());
        assert_eq!(open_note(&key, &sealed).unwrap(), note());
        assert!(open_note(&Key::random(), &sealed).is_err());
    }

    #[test]
    fn lan_packets_put_the_sender_first_and_skip_other_groups() {
        let key = Key::random();
        let packet = lan_packet(&key, &note());
        let from: SocketAddr = "192.168.1.20:5555".parse().unwrap();
        let read = read_lan_packet(&key, &packet, from).unwrap();
        assert_eq!(read.addrs, ["192.168.1.20:47660", "100.64.0.5:47660"]);
        assert!(read_lan_packet(&Key::random(), &packet, from).is_none());
        assert!(read_lan_packet(&key, b"short", from).is_none());
    }

    #[test]
    fn ids_are_stable_valid_and_reveal_nothing() {
        let key = Key::random();
        let group = group_id(&key);
        assert_eq!(group, group_id(&key));
        assert_eq!(group.len(), 32);
        assert!(group.bytes().all(|b| b.is_ascii_hexdigit()));
        assert_eq!(pair_id(&key, "a", "b"), pair_id(&key, "b", "a"));
        assert_ne!(pair_id(&key, "a", "b"), pair_id(&key, "a", "c"));
    }
}
