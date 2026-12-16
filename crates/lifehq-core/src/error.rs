use std::io;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("path is outside the vault: {0}")]
    OutsideVault(String),
    #[error("something is already called {0}")]
    AlreadyExists(String),
    #[error("{0}")]
    Crypto(String),
    #[error("{0}")]
    Backup(String),
    #[error("{0}")]
    Sync(String),
    #[error("server: {0}")]
    Server(String),
    /// An outside web service (address search, Google) failed; the text says what to do.
    #[error("{0}")]
    Web(String),
    #[error(transparent)]
    Io(#[from] io::Error),
}

pub type Result<T> = std::result::Result<T, Error>;
