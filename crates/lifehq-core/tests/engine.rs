//! Two background engines finding and syncing each other over localhost, and a sync
//! session through a real LifeHQ server's relay (when LIFEHQ_SERVER_BIN points at one).

use std::fs;
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;

use lifehq_core::crypto::Key;
use lifehq_core::sync::discovery::{group_id, pair_id};
use lifehq_core::sync::engine::{Engine, Event, Options};
use lifehq_core::sync::scan::State;
use lifehq_core::sync::session::{run, Me};
use lifehq_core::sync::wire::ws_halves;
use tokio::sync::Mutex;
use tokio_tungstenite::tungstenite::client::IntoClientRequest;

fn options(root: &Path, key: &Key, device: &str, manual: Vec<String>) -> Options {
    Options {
        root: root.to_path_buf(),
        key: key.clone(),
        device: device.into(),
        name: device.into(),
        port: 0,
        lan: false,
        server: None,
        manual,
        interval: Duration::from_secs(60),
    }
}

async fn wait_for(path: &Path, text: &str) -> bool {
    for _ in 0..100 {
        if fs::read_to_string(path).is_ok_and(|t| t == text) {
            return true;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    false
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn engines_sync_by_address() {
    let key = Key::random();
    let a = tempfile::tempdir().unwrap();
    let b = tempfile::tempdir().unwrap();
    fs::write(a.path().join("from-a.md"), "hello from a").unwrap();
    fs::write(b.path().join("from-b.md"), "hello from b").unwrap();

    let changed = Arc::new(std::sync::Mutex::new(Vec::<String>::new()));
    let seen = changed.clone();
    let listener: lifehq_core::sync::engine::Listener = Arc::new(move |event| {
        if let Event::Changed(paths) = event {
            seen.lock().unwrap().extend(paths);
        }
    });
    let engine_a = Engine::start(options(a.path(), &key, "a", vec![]), listener);
    let mut port = 0;
    for _ in 0..50 {
        port = engine_a.status().port;
        if port != 0 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    assert_ne!(port, 0, "a listens");
    let engine_b = Engine::start(
        options(b.path(), &key, "b", vec![format!("127.0.0.1:{port}")]),
        Arc::new(|_| {}),
    );

    assert!(wait_for(&b.path().join("from-a.md"), "hello from a").await);
    assert!(wait_for(&a.path().join("from-b.md"), "hello from b").await);
    // The file is written a moment before the change event is reported: wait for both.
    let mut reported = false;
    for _ in 0..50 {
        reported = changed.lock().unwrap().contains(&"from-b.md".to_string());
        if reported {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert!(reported, "a reports the change");

    // A later edit on b reaches a when b syncs.
    fs::write(b.path().join("from-b.md"), "edited on b").unwrap();
    engine_b.sync_now();
    assert!(wait_for(&a.path().join("from-b.md"), "edited on b").await);

    let status = engine_a.status();
    assert!(status
        .peers
        .iter()
        .any(|p| p.device == "b" && p.last_sync.is_some()));
    engine_a.stop();
    engine_b.stop();
}

/// Run with: LIFEHQ_SERVER_BIN=/path/to/lifehq-server cargo test --test engine
#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn syncs_through_a_real_server_relay() {
    let Ok(bin) = std::env::var("LIFEHQ_SERVER_BIN") else {
        eprintln!("skipped: set LIFEHQ_SERVER_BIN to run against a real server");
        return;
    };
    let data = tempfile::tempdir().unwrap();
    let port = std::net::TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let token = "relay-test-token-0123456789";
    let mut server = std::process::Command::new(bin)
        .env("LIFEHQ_TOKEN", token)
        .env("LIFEHQ_ADDR", format!("127.0.0.1:{port}"))
        .env("LIFEHQ_DATA", data.path())
        .env("LIFEHQ_LOG", "warn")
        .spawn()
        .unwrap();
    tokio::time::sleep(Duration::from_millis(500)).await;

    let key = Key::random();
    let url = format!(
        "ws://127.0.0.1:{port}/v1/groups/{}/relay/{}",
        group_id(&key),
        pair_id(&key, "a", "b")
    );
    let open = || async {
        let mut request = url.as_str().into_client_request().unwrap();
        request
            .headers_mut()
            .insert("Authorization", format!("Bearer {token}").parse().unwrap());
        ws_halves(tokio_tungstenite::connect_async(request).await.unwrap().0)
    };
    let a = tempfile::tempdir().unwrap();
    let b = tempfile::tempdir().unwrap();
    let big: Vec<u8> = (0..1_500_000u32).map(|i| (i % 241) as u8).collect();
    fs::write(a.path().join("photo.bin"), &big).unwrap();
    fs::write(b.path().join("note.md"), "from b").unwrap();
    let me_a = Me {
        root: a.path().into(),
        device: "a".into(),
        name: "A".into(),
    };
    let me_b = Me {
        root: b.path().into(),
        device: "b".into(),
        name: "B".into(),
    };
    let (state_a, state_b) = (Mutex::new(State::default()), Mutex::new(State::default()));
    let (ha, hb) = tokio::join!(open(), open());
    let (ra, rb) = tokio::join!(
        run(ha, &key, &me_a, &state_a),
        run(hb, &key, &me_b, &state_b)
    );
    server.kill().ok();
    server.wait().ok();
    ra.unwrap();
    rb.unwrap();
    assert_eq!(fs::read(b.path().join("photo.bin")).unwrap(), big);
    assert_eq!(
        fs::read_to_string(a.path().join("note.md")).unwrap(),
        "from b"
    );
}
