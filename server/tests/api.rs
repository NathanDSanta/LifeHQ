//! The server's HTTP API, end to end through the router, plus the relay over a real socket.

use std::sync::Arc;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use futures_util::{SinkExt, StreamExt};
use http_body_util::BodyExt;
use lifehq_server::{router, AppState, Config};
use tokio_tungstenite::tungstenite::{client::IntoClientRequest, Message};
use tower::ServiceExt;

const TOKEN: &str = "test-token-0123456789";

fn app(dir: &tempfile::TempDir) -> (axum::Router, Arc<AppState>) {
    let state = AppState::new(Config::for_tests(dir.path().to_path_buf(), TOKEN));
    (router(state.clone()), state)
}

fn request(method: &str, uri: &str, body: impl Into<Body>) -> Request<Body> {
    Request::builder()
        .method(method)
        .uri(uri)
        .header("authorization", format!("Bearer {TOKEN}"))
        .body(body.into())
        .unwrap()
}

async fn bytes(response: axum::response::Response) -> Vec<u8> {
    response
        .into_body()
        .collect()
        .await
        .unwrap()
        .to_bytes()
        .to_vec()
}

#[tokio::test]
async fn health_is_open_but_the_api_needs_the_token() {
    let dir = tempfile::tempdir().unwrap();
    let (app, _) = app(&dir);
    let health = Request::get("/health").body(Body::empty()).unwrap();
    assert_eq!(
        app.clone().oneshot(health).await.unwrap().status(),
        StatusCode::OK
    );

    let anonymous = Request::get("/v1/ping").body(Body::empty()).unwrap();
    assert_eq!(
        app.clone().oneshot(anonymous).await.unwrap().status(),
        StatusCode::UNAUTHORIZED
    );
    let wrong = Request::get("/v1/ping")
        .header("authorization", "Bearer nope")
        .body(Body::empty())
        .unwrap();
    assert_eq!(
        app.clone().oneshot(wrong).await.unwrap().status(),
        StatusCode::UNAUTHORIZED
    );
    let ok = app
        .oneshot(request("GET", "/v1/ping", Body::empty()))
        .await
        .unwrap();
    assert_eq!(ok.status(), StatusCode::OK);
}

#[tokio::test]
async fn stores_lists_returns_and_deletes_backups() {
    let dir = tempfile::tempdir().unwrap();
    let (app, _) = app(&dir);
    let name = "2026-12-09T18-00-00Z.lhqbackup";
    let blob = vec![7u8; 300_000];

    let put = app
        .clone()
        .oneshot(request(
            "PUT",
            &format!("/v1/backups/vault1/{name}"),
            blob.clone(),
        ))
        .await
        .unwrap();
    assert_eq!(put.status(), StatusCode::CREATED);

    let list = app
        .clone()
        .oneshot(request("GET", "/v1/backups/vault1", Body::empty()))
        .await
        .unwrap();
    let listed: serde_json::Value = serde_json::from_slice(&bytes(list).await).unwrap();
    assert_eq!(listed[0]["name"], name);
    assert_eq!(listed[0]["size"], 300_000);

    let vaults = app
        .clone()
        .oneshot(request("GET", "/v1/backups", Body::empty()))
        .await
        .unwrap();
    let vaults: serde_json::Value = serde_json::from_slice(&bytes(vaults).await).unwrap();
    assert_eq!(vaults[0]["vault"], "vault1");
    assert_eq!(vaults[0]["count"], 1);

    let got = app
        .clone()
        .oneshot(request(
            "GET",
            &format!("/v1/backups/vault1/{name}"),
            Body::empty(),
        ))
        .await
        .unwrap();
    assert_eq!(bytes(got).await, blob);

    let gone = app
        .clone()
        .oneshot(request(
            "DELETE",
            &format!("/v1/backups/vault1/{name}"),
            Body::empty(),
        ))
        .await
        .unwrap();
    assert_eq!(gone.status(), StatusCode::NO_CONTENT);
    let list = app
        .oneshot(request("GET", "/v1/backups/vault1", Body::empty()))
        .await
        .unwrap();
    assert_eq!(bytes(list).await, b"[]");
}

#[tokio::test]
async fn refuses_bad_names_and_oversized_backups() {
    let dir = tempfile::tempdir().unwrap();
    let (app, _) = app(&dir);
    for uri in [
        "/v1/backups/vault1/notes.zip",
        "/v1/backups/..%2Fetc/2026-12-09T18-00-00Z.lhqbackup",
        "/v1/backups/vault1/..%2F..%2Fx.lhqbackup",
    ] {
        let response = app.clone().oneshot(request("PUT", uri, "x")).await.unwrap();
        assert_eq!(response.status(), StatusCode::BAD_REQUEST, "{uri}");
    }
    let huge = vec![0u8; 9 * 1024 * 1024];
    let response = app
        .clone()
        .oneshot(request(
            "PUT",
            "/v1/backups/vault1/2026-12-09T18-00-00Z.lhqbackup",
            huge,
        ))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::PAYLOAD_TOO_LARGE);
    // Nothing half-written is left over.
    let left: Vec<_> = std::fs::read_dir(dir.path().join("backups/vault1"))
        .unwrap()
        .collect();
    assert!(left.is_empty());
}

#[tokio::test]
async fn devices_find_each_other_on_the_board() {
    let dir = tempfile::tempdir().unwrap();
    let (app, _) = app(&dir);
    let put = app
        .clone()
        .oneshot(request(
            "PUT",
            "/v1/groups/g1/peers/laptop",
            vec![1u8, 2, 3],
        ))
        .await
        .unwrap();
    assert_eq!(put.status(), StatusCode::NO_CONTENT);
    let list = app
        .clone()
        .oneshot(request("GET", "/v1/groups/g1/peers", Body::empty()))
        .await
        .unwrap();
    let notes: serde_json::Value = serde_json::from_slice(&bytes(list).await).unwrap();
    assert_eq!(notes[0]["device"], "laptop");
    assert_eq!(notes[0]["blob"], "AQID");
    let other = app
        .oneshot(request("GET", "/v1/groups/g2/peers", Body::empty()))
        .await
        .unwrap();
    assert_eq!(bytes(other).await, b"[]");
}

#[tokio::test]
async fn relay_passes_messages_between_two_devices() {
    let dir = tempfile::tempdir().unwrap();
    let (app, _) = app(&dir);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    let open = || async {
        let mut req = format!("ws://{addr}/v1/groups/g1/relay/pair1")
            .into_client_request()
            .unwrap();
        req.headers_mut()
            .insert("authorization", format!("Bearer {TOKEN}").parse().unwrap());
        tokio_tungstenite::connect_async(req).await.unwrap().0
    };
    let mut a = open().await;
    let mut b = open().await;
    a.send(Message::Binary(b"hello from a".to_vec().into()))
        .await
        .unwrap();
    let got = b.next().await.unwrap().unwrap();
    assert_eq!(got.into_data().as_ref(), b"hello from a");
    b.send(Message::Binary(b"hi a".to_vec().into()))
        .await
        .unwrap();
    assert_eq!(
        a.next().await.unwrap().unwrap().into_data().as_ref(),
        b"hi a"
    );
    a.close(None).await.unwrap();
    // b sees the conversation end.
    let end = tokio::time::timeout(std::time::Duration::from_secs(5), b.next())
        .await
        .unwrap();
    assert!(matches!(
        end,
        None | Some(Ok(Message::Close(_))) | Some(Err(_))
    ));
}

#[tokio::test]
async fn relay_pairs_devices_that_arrive_at_the_same_moment() {
    let dir = tempfile::tempdir().unwrap();
    let (app, _) = app(&dir);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

    for round in 0..25 {
        let open = || async move {
            let mut req = format!("ws://{addr}/v1/groups/g1/relay/race{round}")
                .into_client_request()
                .unwrap();
            req.headers_mut()
                .insert("authorization", format!("Bearer {TOKEN}").parse().unwrap());
            tokio_tungstenite::connect_async(req).await.unwrap().0
        };
        let (mut a, mut b) = tokio::join!(open(), open());
        a.send(Message::Binary(b"ping".to_vec().into()))
            .await
            .unwrap();
        let got = tokio::time::timeout(std::time::Duration::from_secs(5), b.next())
            .await
            .unwrap_or_else(|_| panic!("round {round}: the two devices never met"));
        assert_eq!(got.unwrap().unwrap().into_data().as_ref(), b"ping");
    }
}
