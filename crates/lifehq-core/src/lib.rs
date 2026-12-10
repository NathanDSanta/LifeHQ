//! Core logic for LifeHQ that does not depend on the desktop shell.
//!
//! The vault is a plain folder of Markdown files. Every path the UI sends is
//! relative to that folder, and [`Vault`] makes sure it can never escape it.

mod error;
pub mod hub;
mod music;
mod vault;

pub use error::{Error, Result};
pub use music::{find_audio_files, AudioFile};
pub use vault::{Entry, Vault};
