//! Two vaults syncing with each other over an in-memory pipe, end to end.

use std::fs;
use std::path::Path;

use lifehq_core::crypto::Key;
use lifehq_core::sync::scan::State;
use lifehq_core::sync::session::{run, Me, Report};
use lifehq_core::sync::wire::stream_halves;
use tokio::sync::Mutex;

struct Device {
    dir: tempfile::TempDir,
    me: Me,
    state: Mutex<State>,
}

impl Device {
    fn new(id: &str) -> Self {
        let dir = tempfile::tempdir().unwrap();
        let me = Me {
            root: dir.path().to_path_buf(),
            device: id.into(),
            name: id.into(),
        };
        Device {
            dir,
            me,
            state: Mutex::new(State::default()),
        }
    }
    fn root(&self) -> &Path {
        self.dir.path()
    }
    fn write(&self, rel: &str, text: impl AsRef<[u8]>) {
        let path = self.root().join(rel);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, text).unwrap();
    }
    fn read(&self, rel: &str) -> Option<String> {
        fs::read_to_string(self.root().join(rel)).ok()
    }
}

/// One sync between a and b; returns both reports.
async fn sync(a: &Device, b: &Device, key: &Key) -> (Report, Report) {
    let (pa, pb) = tokio::io::duplex(64 * 1024);
    let (ra, rb) = tokio::join!(
        run(stream_halves(pa), key, &a.me, &a.state),
        run(stream_halves(pb), key, &b.me, &b.state)
    );
    (ra.unwrap(), rb.unwrap())
}

/// File times have millisecond precision; make sure an edit gets a later one.
async fn tick() {
    tokio::time::sleep(std::time::Duration::from_millis(15)).await;
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn two_devices_end_up_with_the_same_vault() {
    let key = Key::random();
    let laptop = Device::new("laptop");
    let desktop = Device::new("desktop");
    laptop.write("Diary/2026-12-09.md", "Coffee with Ana");
    laptop.write(".lifehq/settings.json", "{\"vaultName\":\"Home\"}");
    laptop.write(".lifehq/workspace.json", "laptop tabs");
    desktop.write("Projects/LifeHQ.md", "# LifeHQ");
    // Bigger than one piece, and not text.
    let picture: Vec<u8> = (0..700_000u32).map(|i| (i % 253) as u8).collect();
    desktop.write("Attachments/photo.bin", &picture);

    let (on_laptop, on_desktop) = sync(&laptop, &desktop, &key).await;
    assert_eq!(on_laptop.peer_name, "desktop");
    assert_eq!(
        laptop.read("Projects/LifeHQ.md").as_deref(),
        Some("# LifeHQ")
    );
    assert_eq!(
        fs::read(laptop.root().join("Attachments/photo.bin")).unwrap(),
        picture
    );
    assert_eq!(
        desktop.read("Diary/2026-12-09.md").as_deref(),
        Some("Coffee with Ana")
    );
    assert_eq!(
        desktop.read(".lifehq/settings.json").as_deref(),
        Some("{\"vaultName\":\"Home\"}")
    );
    // Each device keeps its own open tabs.
    assert_eq!(desktop.read(".lifehq/workspace.json"), None);
    assert_eq!(on_laptop.changed.len(), 2);
    assert_eq!(on_desktop.changed.len(), 2);

    // Nothing new: nothing moves.
    let (again_laptop, again_desktop) = sync(&laptop, &desktop, &key).await;
    assert!(again_laptop.changed.is_empty() && again_desktop.changed.is_empty());
    assert_eq!(again_laptop.sent + again_desktop.sent, 0);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn edits_and_deletions_travel_and_deleted_files_go_to_the_trash() {
    let key = Key::random();
    let a = Device::new("a");
    let b = Device::new("b");
    a.write("note.md", "v1");
    a.write("old.md", "bye");
    sync(&a, &b, &key).await;

    tick().await;
    a.write("note.md", "v2");
    fs::remove_file(a.root().join("old.md")).unwrap();
    sync(&a, &b, &key).await;
    assert_eq!(b.read("note.md").as_deref(), Some("v2"));
    assert_eq!(b.read("old.md"), None);
    assert_eq!(b.read(".trash/old.md").as_deref(), Some("bye"));

    // And back the other way.
    tick().await;
    b.write("note.md", "v3 from b");
    sync(&a, &b, &key).await;
    assert_eq!(a.read("note.md").as_deref(), Some("v3 from b"));
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn both_edited_keeps_both_versions() {
    let key = Key::random();
    let a = Device::new("a");
    let b = Device::new("b");
    a.write("plan.md", "start");
    sync(&a, &b, &key).await;

    tick().await;
    a.write("plan.md", "a's idea");
    tick().await;
    b.write("plan.md", "b's idea"); // newer: it wins the name
    let (on_a, _) = sync(&a, &b, &key).await;
    assert_eq!(a.read("plan.md").as_deref(), Some("b's idea"));
    assert_eq!(on_a.conflicts.len(), 1);
    let copy = &on_a.conflicts[0];
    assert!(copy.starts_with("plan (conflict a "), "{copy}");
    assert_eq!(a.read(copy).as_deref(), Some("a's idea"));

    // The copy reaches b next time, so both keep both.
    sync(&a, &b, &key).await;
    assert_eq!(b.read(copy).as_deref(), Some("a's idea"));
    assert_eq!(b.read("plan.md").as_deref(), Some("b's idea"));
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn an_edit_beats_a_deletion() {
    let key = Key::random();
    let a = Device::new("a");
    let b = Device::new("b");
    a.write("keep.md", "v1");
    sync(&a, &b, &key).await;

    fs::remove_file(b.root().join("keep.md")).unwrap();
    tick().await;
    a.write("keep.md", "v2, still needed");
    // Make sure the deletion looks newer than the edit.
    tick().await;
    sync(&a, &b, &key).await;
    sync(&a, &b, &key).await;
    assert_eq!(a.read("keep.md").as_deref(), Some("v2, still needed"));
    assert_eq!(b.read("keep.md").as_deref(), Some("v2, still needed"));
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn three_devices_agree_through_a_middle_one() {
    let key = Key::random();
    let a = Device::new("a");
    let b = Device::new("b");
    let c = Device::new("c");
    a.write("shared.md", "from a");
    sync(&a, &b, &key).await;
    sync(&b, &c, &key).await;
    assert_eq!(c.read("shared.md").as_deref(), Some("from a"));
    tick().await;
    c.write("shared.md", "c edited");
    sync(&b, &c, &key).await;
    let (on_a, _) = sync(&a, &b, &key).await;
    assert_eq!(a.read("shared.md").as_deref(), Some("c edited"));
    assert!(
        on_a.conflicts.is_empty(),
        "a did not edit it, so no conflict"
    );
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_device_with_another_key_gets_nothing() {
    let a = Device::new("a");
    let b = Device::new("b");
    a.write("secret.md", "private");
    let (pa, pb) = tokio::io::duplex(64 * 1024);
    let (one, other) = (Key::random(), Key::random());
    let (ra, rb) = tokio::join!(
        run(stream_halves(pa), &one, &a.me, &a.state),
        run(stream_halves(pb), &other, &b.me, &b.state)
    );
    assert!(ra.is_err() && rb.is_err());
    assert_eq!(b.read("secret.md"), None);
}
