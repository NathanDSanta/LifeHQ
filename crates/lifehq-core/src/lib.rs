//! Core logic for LifeHQ that does not depend on the desktop shell.
//!
//! The vault is a plain folder of Markdown files. Every path the UI sends is
//! relative to that folder, and [`Vault`] makes sure it can never escape it.

pub mod backup;
pub mod crypto;
mod error;
pub mod geocode;
pub mod github;
pub mod google;
pub mod instagram;
mod music;
pub mod repos;
pub mod server;
pub mod sync;
mod vault;
pub mod worktree;

pub use error::{Error, Result};
pub use music::{find_audio_files, AudioFile};
pub use vault::{Entry, Vault};
