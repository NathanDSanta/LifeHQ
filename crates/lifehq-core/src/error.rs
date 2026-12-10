use std::io;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("path is outside the vault: {0}")]
    OutsideVault(String),
    #[error("something is already called {0}")]
    AlreadyExists(String),
    #[error(transparent)]
    Io(#[from] io::Error),
}

pub type Result<T> = std::result::Result<T, Error>;
