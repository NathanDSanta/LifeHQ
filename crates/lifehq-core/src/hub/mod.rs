//! The 3D hub's settings and the protocol between the app and its hub process.

pub mod games;
pub mod graphics;
pub mod relay;

pub use graphics::{GameAction, GpuMode, HubGraphics, Quality, UnknownName};
