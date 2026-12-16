//! Settings come from environment variables, the usual way for a Docker service.

use std::net::SocketAddr;
use std::path::PathBuf;

#[derive(Clone, Debug)]
pub struct Config {
    /// LIFEHQ_ADDR, default 0.0.0.0:8787.
    pub addr: SocketAddr,
    /// LIFEHQ_DATA, default /data. Backups are kept under it.
    pub data_dir: PathBuf,
    /// LIFEHQ_TOKEN: the shared secret every device sends. Required.
    pub token: String,
    /// LIFEHQ_MAX_BACKUP_MB, default 2048: the biggest backup accepted.
    pub max_backup_bytes: u64,
    /// LIFEHQ_KEEP_BACKUPS, default 0 (keep all): per vault, only the newest N are kept.
    pub keep_backups: usize,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let var = |name: &str| std::env::var(name).ok().filter(|v| !v.trim().is_empty());
        let token = var("LIFEHQ_TOKEN").ok_or(
            "LIFEHQ_TOKEN is not set. Make one with `openssl rand -hex 32` and put it in your .env",
        )?;
        if token.len() < 16 {
            return Err("LIFEHQ_TOKEN is too short: use at least 16 characters".into());
        }
        let addr = var("LIFEHQ_ADDR")
            .unwrap_or_else(|| "0.0.0.0:8787".into())
            .parse()
            .map_err(|e| format!("LIFEHQ_ADDR: {e}"))?;
        let max_mb: u64 = parse_or(var("LIFEHQ_MAX_BACKUP_MB"), 2048, "LIFEHQ_MAX_BACKUP_MB")?;
        Ok(Self {
            addr,
            data_dir: var("LIFEHQ_DATA").unwrap_or_else(|| "/data".into()).into(),
            token,
            max_backup_bytes: max_mb * 1024 * 1024,
            keep_backups: parse_or(var("LIFEHQ_KEEP_BACKUPS"), 0, "LIFEHQ_KEEP_BACKUPS")?,
        })
    }

    /// A config for tests and examples.
    pub fn for_tests(data_dir: PathBuf, token: &str) -> Self {
        Self {
            addr: "127.0.0.1:0".parse().unwrap(),
            data_dir,
            token: token.into(),
            max_backup_bytes: 8 * 1024 * 1024,
            keep_backups: 0,
        }
    }

    pub fn backups_dir(&self) -> PathBuf {
        self.data_dir.join("backups")
    }
}

fn parse_or<T: std::str::FromStr>(
    value: Option<String>,
    default: T,
    name: &str,
) -> Result<T, String>
where
    T::Err: std::fmt::Display,
{
    match value {
        None => Ok(default),
        Some(v) => v.trim().parse().map_err(|e| format!("{name}: {e}")),
    }
}
