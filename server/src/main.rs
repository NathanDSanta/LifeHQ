//! `lifehq-server` runs the server. `lifehq-server healthcheck` asks a running one if
//! it is well (Docker's HEALTHCHECK uses it, as the image has no curl).

use std::process::ExitCode;

use lifehq_server::{router, AppState, Config, VERSION};
use tokio::io::{AsyncReadExt, AsyncWriteExt};

#[tokio::main]
async fn main() -> ExitCode {
    let command = std::env::args().nth(1).unwrap_or_default();
    match command.as_str() {
        "" | "serve" => serve().await,
        "healthcheck" => healthcheck().await,
        "--version" | "-V" => {
            println!("lifehq-server {VERSION}");
            ExitCode::SUCCESS
        }
        _ => {
            println!(
                "lifehq-server {VERSION}\n\nUsage: lifehq-server [serve | healthcheck | --version]"
            );
            println!("Settings come from LIFEHQ_TOKEN, LIFEHQ_ADDR, LIFEHQ_DATA,");
            println!("LIFEHQ_MAX_BACKUP_MB and LIFEHQ_KEEP_BACKUPS. See server/README.md.");
            ExitCode::from(2)
        }
    }
}

async fn serve() -> ExitCode {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_env("LIFEHQ_LOG")
                .unwrap_or_else(|_| "info".into()),
        )
        .init();
    let config = match Config::from_env() {
        Ok(config) => config,
        Err(problem) => {
            eprintln!("lifehq-server: {problem}");
            return ExitCode::FAILURE;
        }
    };
    if let Err(error) = tokio::fs::create_dir_all(config.backups_dir()).await {
        eprintln!(
            "lifehq-server: cannot use {}: {error}",
            config.data_dir.display()
        );
        return ExitCode::FAILURE;
    }
    let listener = match tokio::net::TcpListener::bind(config.addr).await {
        Ok(listener) => listener,
        Err(error) => {
            eprintln!("lifehq-server: cannot listen on {}: {error}", config.addr);
            return ExitCode::FAILURE;
        }
    };
    tracing::info!(addr = %config.addr, data = %config.data_dir.display(), "lifehq-server {VERSION} ready");
    let app = router(AppState::new(config));
    let shutdown = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let shutdown = async {
        let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("signal handler");
        tokio::select! {
            _ = shutdown => {},
            _ = term.recv() => {},
        }
    };
    match axum::serve(listener, app)
        .with_graceful_shutdown(shutdown)
        .await
    {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("lifehq-server: {error}");
            ExitCode::FAILURE
        }
    }
}

/// A bare HTTP GET of /health on the local port, so the image needs no extra tools.
async fn healthcheck() -> ExitCode {
    let port = std::env::var("LIFEHQ_ADDR")
        .ok()
        .and_then(|a| a.rsplit(':').next().map(str::to_string))
        .unwrap_or_else(|| "8787".into());
    let check = async {
        let mut stream = tokio::net::TcpStream::connect(format!("127.0.0.1:{port}")).await?;
        stream
            .write_all(b"GET /health HTTP/1.0\r\nHost: localhost\r\n\r\n")
            .await?;
        let mut reply = String::new();
        stream.read_to_string(&mut reply).await?;
        Ok::<bool, std::io::Error>(
            reply.starts_with("HTTP/1.0 200") || reply.starts_with("HTTP/1.1 200"),
        )
    };
    match tokio::time::timeout(std::time::Duration::from_secs(5), check).await {
        Ok(Ok(true)) => ExitCode::SUCCESS,
        _ => ExitCode::FAILURE,
    }
}
