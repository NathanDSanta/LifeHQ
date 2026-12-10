//! How two devices talk: messages, framed and encrypted, over a direct TCP connection
//! or through the server's relay (a WebSocket). Either way the bytes are sealed with
//! keys only the two devices have.
//!
//! Handshake: each side sends 32 random bytes in the clear. Both then derive two fresh
//! session keys (one per direction) from the group key and both random values, so every
//! connection has its own keys. Every frame carries a counter in its sealed data, so
//! frames can't be replayed, dropped or reordered without the other side noticing.

use futures_util::future::BoxFuture;
use futures_util::{SinkExt, StreamExt};
use hkdf::Hkdf;
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use tokio_tungstenite::tungstenite::Message;

use crate::crypto::{random_bytes, Key};
use crate::{Error, Result};

/// Bigger frames are refused (files travel in 256 KiB pieces).
const MAX_FRAME: usize = 4 * 1024 * 1024;
pub const PIECE: usize = 256 * 1024;
pub const PROTOCOL: u32 = 1;

/// One manifest entry on the wire.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Entry {
    pub path: String,
    pub hash: String,
    pub time: i64,
    pub size: u64,
    pub deleted: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Msg {
    Hello {
        device: String,
        name: String,
        protocol: u32,
    },
    Manifest(Vec<Entry>),
    Want(Vec<String>),
    FileStart(Entry),
    Piece(Vec<u8>),
    FileEnd,
    /// The file changed or vanished since the manifest was sent; ask again next time.
    Missing(String),
    /// Sent once all the other side's wants were served.
    Done,
}

/// Sends raw frames.
pub trait FrameSink: Send {
    fn send(&mut self, frame: Vec<u8>) -> BoxFuture<'_, Result<()>>;
    fn close(&mut self) -> BoxFuture<'_, ()>;
}

/// Receives raw frames; None when the other side has gone.
pub trait FrameSource: Send {
    fn recv(&mut self) -> BoxFuture<'_, Result<Option<Vec<u8>>>>;
}

pub type Halves = (Box<dyn FrameSink>, Box<dyn FrameSource>);

/// A byte stream (a TCP connection, or an in-memory pipe in tests), framed by length.
pub fn stream_halves<S>(stream: S) -> Halves
where
    S: AsyncRead + AsyncWrite + Send + 'static,
{
    let (read, write) = tokio::io::split(stream);
    (Box::new(StreamSink(write)), Box::new(StreamSource(read)))
}

struct StreamSink<W>(W);
struct StreamSource<R>(R);

impl<W: AsyncWrite + Unpin + Send> FrameSink for StreamSink<W> {
    fn send(&mut self, frame: Vec<u8>) -> BoxFuture<'_, Result<()>> {
        Box::pin(async move {
            self.0
                .write_all(&(frame.len() as u32).to_le_bytes())
                .await?;
            self.0.write_all(&frame).await?;
            self.0.flush().await?;
            Ok(())
        })
    }
    fn close(&mut self) -> BoxFuture<'_, ()> {
        Box::pin(async move {
            let _ = self.0.shutdown().await;
        })
    }
}

impl<R: AsyncRead + Unpin + Send> FrameSource for StreamSource<R> {
    fn recv(&mut self) -> BoxFuture<'_, Result<Option<Vec<u8>>>> {
        Box::pin(async move {
            let mut len = [0u8; 4];
            match self.0.read_exact(&mut len).await {
                Ok(_) => {}
                Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => return Ok(None),
                Err(e) => return Err(e.into()),
            }
            let len = u32::from_le_bytes(len) as usize;
            if len > MAX_FRAME {
                return Err(Error::Sync(
                    "the other device sent too big a message".into(),
                ));
            }
            let mut frame = vec![0u8; len];
            self.0.read_exact(&mut frame).await?;
            Ok(Some(frame))
        })
    }
}

type Ws =
    tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>;

/// A relay WebSocket: each binary message is one frame.
pub fn ws_halves(ws: Ws) -> Halves {
    let (sink, source) = ws.split();
    (Box::new(WsSink(sink)), Box::new(WsSource(source)))
}

struct WsSink(futures_util::stream::SplitSink<Ws, Message>);
struct WsSource(futures_util::stream::SplitStream<Ws>);

impl FrameSink for WsSink {
    fn send(&mut self, frame: Vec<u8>) -> BoxFuture<'_, Result<()>> {
        Box::pin(async move {
            self.0
                .send(Message::Binary(frame.into()))
                .await
                .map_err(|e| Error::Sync(format!("relay: {e}")))
        })
    }
    fn close(&mut self) -> BoxFuture<'_, ()> {
        Box::pin(async move {
            let _ = self.0.close().await;
        })
    }
}

impl FrameSource for WsSource {
    fn recv(&mut self) -> BoxFuture<'_, Result<Option<Vec<u8>>>> {
        Box::pin(async move {
            loop {
                match self.0.next().await {
                    None | Some(Ok(Message::Close(_))) => return Ok(None),
                    Some(Ok(Message::Binary(bytes))) => {
                        if bytes.len() > MAX_FRAME {
                            return Err(Error::Sync(
                                "the other device sent too big a message".into(),
                            ));
                        }
                        return Ok(Some(bytes.to_vec()));
                    }
                    Some(Ok(_)) => continue, // pings and the like
                    Some(Err(e)) => return Err(Error::Sync(format!("relay: {e}"))),
                }
            }
        })
    }
}

/// The sending half of an encrypted channel.
pub struct SecureSink {
    sink: Box<dyn FrameSink>,
    key: Key,
    counter: u64,
}

/// The receiving half of an encrypted channel.
pub struct SecureSource {
    source: Box<dyn FrameSource>,
    key: Key,
    counter: u64,
}

impl SecureSink {
    pub async fn send(&mut self, msg: &Msg) -> Result<()> {
        let plain = postcard::to_stdvec(msg).map_err(|e| Error::Sync(e.to_string()))?;
        let sealed = self.key.seal(&plain, &self.counter.to_le_bytes());
        self.counter += 1;
        self.sink.send(sealed).await
    }

    pub async fn close(&mut self) {
        self.sink.close().await;
    }
}

impl SecureSource {
    /// The next message, or None when the other side has finished.
    pub async fn recv(&mut self) -> Result<Option<Msg>> {
        let Some(frame) = self.source.recv().await? else {
            return Ok(None);
        };
        let plain = self
            .key
            .open(&frame, &self.counter.to_le_bytes())
            .map_err(|_| Error::Sync("the other device is not in this sync group".into()))?;
        self.counter += 1;
        postcard::from_bytes(&plain)
            .map(Some)
            .map_err(|_| Error::Sync("the other device sent something unreadable".into()))
    }
}

/// Runs the handshake and returns the encrypted halves.
pub async fn secure(halves: Halves, group: &Key) -> Result<(SecureSink, SecureSource)> {
    let (mut sink, mut source) = halves;
    let mine = random_bytes::<32>();
    sink.send(mine.to_vec()).await?;
    let theirs = source
        .recv()
        .await?
        .ok_or_else(|| Error::Sync("the other device hung up".into()))?;
    if theirs.len() != 32 {
        return Err(Error::Sync(
            "the other device is not a LifeHQ sync peer".into(),
        ));
    }
    if theirs[..] == mine[..] {
        return Err(Error::Sync("connected to itself".into()));
    }
    // The same salt on both sides: the two random values, smaller first.
    let (low, high) = if mine[..] < theirs[..] {
        (&mine[..], &theirs[..])
    } else {
        (&theirs[..], &mine[..])
    };
    let salt = [low, high].concat();
    let hk = Hkdf::<Sha256>::new(Some(&salt), &group.derive("sync session v1").0);
    let key = |label: &[u8]| {
        let mut out = [0u8; 32];
        hk.expand(label, &mut out).expect("valid length");
        Key(out)
    };
    let (from_low, from_high) = (key(b"from low"), key(b"from high"));
    let i_am_low = mine[..] < theirs[..];
    let (send_key, recv_key) = if i_am_low {
        (from_low, from_high)
    } else {
        (from_high, from_low)
    };
    Ok((
        SecureSink {
            sink,
            key: send_key,
            counter: 0,
        },
        SecureSource {
            source,
            key: recv_key,
            counter: 0,
        },
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn talks_securely_over_a_pipe() {
        let (a, b) = tokio::io::duplex(1 << 16);
        let group = Key::random();
        let (left, right) = tokio::join!(
            secure(stream_halves(a), &group),
            secure(stream_halves(b), &group)
        );
        let (mut a_tx, mut a_rx) = left.unwrap();
        let (mut b_tx, mut b_rx) = right.unwrap();
        a_tx.send(&Msg::Want(vec!["a.md".into()])).await.unwrap();
        b_tx.send(&Msg::Done).await.unwrap();
        assert_eq!(
            b_rx.recv().await.unwrap(),
            Some(Msg::Want(vec!["a.md".into()]))
        );
        assert_eq!(a_rx.recv().await.unwrap(), Some(Msg::Done));
    }

    #[tokio::test]
    async fn strangers_can_not_talk() {
        let (a, b) = tokio::io::duplex(1 << 16);
        let (one, other) = (Key::random(), Key::random());
        let (left, right) = tokio::join!(
            secure(stream_halves(a), &one),
            secure(stream_halves(b), &other)
        );
        let (mut a_tx, _) = left.unwrap();
        let (_, mut b_rx) = right.unwrap();
        a_tx.send(&Msg::Done).await.unwrap();
        assert!(b_rx.recv().await.is_err());
    }
}
