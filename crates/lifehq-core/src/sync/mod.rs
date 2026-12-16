//! Peer-to-peer sync between your devices, end-to-end encrypted.
//!
//! - [`scan`] keeps track of what this device has.
//! - [`plan`] decides, file by file, which side has the newer version.
//! - [`wire`] is the encrypted conversation between two devices.
//! - [`session`] runs one sync with one device.
//! - [`discovery`] finds devices: on the local network, through the server, or by address.
//! - [`engine`] keeps all of that running in the background.

pub mod discovery;
pub mod engine;
pub mod plan;
pub mod scan;
pub mod session;
pub mod wire;
