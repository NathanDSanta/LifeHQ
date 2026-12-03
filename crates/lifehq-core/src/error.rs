use std::io;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("path is outside the vault: {0}")]
    OutsideVault(String),
    #[error(transparent)]
    Io(#[from] io::Error),
}

pub type Result<T> = std::result::Result<T, Error>;
