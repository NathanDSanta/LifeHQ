//! The encryption used by sync and backups. Nothing leaves a device unencrypted.
//!
//! - Data is sealed with XChaCha20-Poly1305: secret and tamper-proof. Each message gets a
//!   fresh random 24-byte nonce, which is safe to pick at random at this size.
//! - Backups use a key stretched from your passphrase with Argon2id, so guessing it is slow.
//! - Sync uses a random 256-bit key, shared between devices as a pairing code.
//! - Sub-keys for each purpose come from HKDF-SHA256, so no key is used for two jobs.

use argon2::{Algorithm, Argon2, Params, Version};
use chacha20poly1305::aead::{Aead, KeyInit, Payload};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use hkdf::Hkdf;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::{Error, Result};

pub const NONCE_LEN: usize = 24;
pub const TAG_LEN: usize = 16;

/// A 256-bit secret key.
#[derive(Clone, PartialEq, Eq)]
pub struct Key(pub [u8; 32]);

impl std::fmt::Debug for Key {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("Key(…)") // never print the secret
    }
}

impl Key {
    pub fn random() -> Self {
        let mut bytes = [0u8; 32];
        rand::rngs::OsRng.fill_bytes(&mut bytes);
        Self(bytes)
    }

    /// A key for one purpose, made from this one. Different labels give unrelated keys.
    pub fn derive(&self, label: &str) -> Key {
        let hk = Hkdf::<Sha256>::new(None, &self.0);
        let mut out = [0u8; 32];
        hk.expand(label.as_bytes(), &mut out)
            .expect("32 bytes is a valid HKDF length");
        Key(out)
    }

    /// Encrypts `plain`. The output is nonce ‖ ciphertext ‖ tag. `aad` is checked but not hidden.
    pub fn seal(&self, plain: &[u8], aad: &[u8]) -> Vec<u8> {
        let mut nonce = [0u8; NONCE_LEN];
        rand::rngs::OsRng.fill_bytes(&mut nonce);
        let cipher = XChaCha20Poly1305::new((&self.0).into());
        let sealed = cipher
            .encrypt(XNonce::from_slice(&nonce), Payload { msg: plain, aad })
            .expect("encryption with a valid key cannot fail");
        let mut out = Vec::with_capacity(NONCE_LEN + sealed.len());
        out.extend_from_slice(&nonce);
        out.extend_from_slice(&sealed);
        out
    }

    /// Decrypts what [`Key::seal`] made. Fails if the key is wrong or anything was changed.
    pub fn open(&self, sealed: &[u8], aad: &[u8]) -> Result<Vec<u8>> {
        if sealed.len() < NONCE_LEN + TAG_LEN {
            return Err(Error::Crypto("message too short".into()));
        }
        let (nonce, body) = sealed.split_at(NONCE_LEN);
        XChaCha20Poly1305::new((&self.0).into())
            .decrypt(XNonce::from_slice(nonce), Payload { msg: body, aad })
            .map_err(|_| Error::Crypto("wrong key, or the data was changed".into()))
    }

    /// A one-way fingerprint, safe to show or send: it says nothing about the key.
    pub fn fingerprint(&self, label: &str) -> String {
        let digest = Sha256::digest(self.derive(label).0);
        data_encoding::HEXLOWER.encode(&digest[..16])
    }
}

/// How hard Argon2id works to turn a passphrase into a key. Saved with each backup,
/// so old backups still open if the defaults change.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct KdfParams {
    /// Memory in KiB.
    pub m: u32,
    /// Passes.
    pub t: u32,
    /// Lanes.
    pub p: u32,
}

impl Default for KdfParams {
    /// 64 MiB and 3 passes: about half a second on a laptop, painful for anyone guessing.
    fn default() -> Self {
        Self {
            m: 64 * 1024,
            t: 3,
            p: 1,
        }
    }
}

impl KdfParams {
    /// Quick settings for tests only.
    pub fn for_tests() -> Self {
        Self { m: 256, t: 1, p: 1 }
    }
}

/// Turns a passphrase into a key with Argon2id.
pub fn passphrase_key(passphrase: &str, salt: &[u8], params: KdfParams) -> Result<Key> {
    let params = Params::new(params.m, params.t, params.p, Some(32))
        .map_err(|e| Error::Crypto(format!("bad key settings: {e}")))?;
    let mut out = [0u8; 32];
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
        .hash_password_into(passphrase.as_bytes(), salt, &mut out)
        .map_err(|e| Error::Crypto(format!("could not make the key: {e}")))?;
    Ok(Key(out))
}

pub fn random_bytes<const N: usize>() -> [u8; N] {
    let mut out = [0u8; N];
    rand::rngs::OsRng.fill_bytes(&mut out);
    out
}

/// Short random id, e.g. for a device or a vault: 16 hex characters.
pub fn random_id() -> String {
    data_encoding::HEXLOWER.encode(&random_bytes::<8>())
}

const CODE_PREFIX: &str = "LHQ1";

/// The pairing code for a sync key: "LHQ1-" and the key in Base32 with a check
/// character, in groups of four so it can be read out or typed.
pub fn pairing_code(key: &Key) -> String {
    let mut bytes = key.0.to_vec();
    bytes.push(Sha256::digest(key.0)[0]); // catches typos
    let text = data_encoding::BASE32_NOPAD.encode(&bytes);
    let groups: Vec<&str> = text
        .as_bytes()
        .chunks(4)
        .map(|c| std::str::from_utf8(c).expect("base32 is ascii"))
        .collect();
    format!("{CODE_PREFIX}-{}", groups.join("-"))
}

/// Reads a pairing code, forgiving spaces, dashes and lower case.
pub fn parse_pairing_code(code: &str) -> Result<Key> {
    let clean: String = code
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>()
        .to_uppercase();
    let body = clean
        .strip_prefix(CODE_PREFIX)
        .ok_or_else(|| Error::Crypto("that is not a LifeHQ pairing code".into()))?;
    let bytes = data_encoding::BASE32_NOPAD
        .decode(body.as_bytes())
        .map_err(|_| Error::Crypto("the pairing code has a typo".into()))?;
    if bytes.len() != 33 {
        return Err(Error::Crypto(
            "the pairing code is too short or too long".into(),
        ));
    }
    let mut key = [0u8; 32];
    key.copy_from_slice(&bytes[..32]);
    if Sha256::digest(key)[0] != bytes[32] {
        return Err(Error::Crypto("the pairing code has a typo".into()));
    }
    Ok(Key(key))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seals_and_opens() {
        let key = Key::random();
        let sealed = key.seal(b"dear diary", b"header");
        assert_ne!(&sealed[NONCE_LEN..NONCE_LEN + 10], b"dear diary");
        assert_eq!(key.open(&sealed, b"header").unwrap(), b"dear diary");
    }

    #[test]
    fn refuses_wrong_keys_and_changes() {
        let key = Key::random();
        let mut sealed = key.seal(b"dear diary", b"");
        assert!(Key::random().open(&sealed, b"").is_err());
        assert!(key.open(&sealed, b"other header").is_err());
        sealed[NONCE_LEN + 2] ^= 1;
        assert!(key.open(&sealed, b"").is_err());
        assert!(key.open(&[0; 10], b"").is_err());
    }

    #[test]
    fn same_message_seals_differently_each_time() {
        let key = Key::random();
        assert_ne!(key.seal(b"x", b""), key.seal(b"x", b""));
    }

    #[test]
    fn derived_keys_differ_by_label() {
        let key = Key::random();
        assert_ne!(key.derive("a"), key.derive("b"));
        assert_eq!(key.derive("a"), key.derive("a"));
        assert_ne!(key.fingerprint("group"), key.fingerprint("other"));
    }

    #[test]
    fn passphrases_make_stable_keys() {
        let salt = [7u8; 16];
        let params = KdfParams::for_tests();
        let a = passphrase_key("correct horse", &salt, params).unwrap();
        assert_eq!(a, passphrase_key("correct horse", &salt, params).unwrap());
        assert_ne!(a, passphrase_key("correct horse!", &salt, params).unwrap());
        assert_ne!(
            a,
            passphrase_key("correct horse", &[8u8; 16], params).unwrap()
        );
    }

    #[test]
    fn pairing_codes_round_trip_and_catch_typos() {
        let key = Key::random();
        let code = pairing_code(&key);
        assert!(code.starts_with("LHQ1-"));
        assert_eq!(parse_pairing_code(&code).unwrap(), key);
        assert_eq!(
            parse_pairing_code(&code.to_lowercase().replace('-', " ")).unwrap(),
            key
        );
        let mut typo = code.clone().into_bytes();
        let last = typo.len() - 1;
        typo[last] = if typo[last] == b'A' { b'B' } else { b'A' };
        assert!(parse_pairing_code(std::str::from_utf8(&typo).unwrap()).is_err());
        assert!(parse_pairing_code("hello").is_err());
    }
}
