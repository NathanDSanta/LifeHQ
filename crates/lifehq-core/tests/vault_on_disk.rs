//! Integration test: a realistic vault on a real disk, through the public API only.

use lifehq_core::{find_audio_files, Vault};

#[test]
fn a_day_of_use() {
    let dir = tempfile::tempdir().unwrap();
    let vault = Vault::new(dir.path());

    vault
        .write("Diary/2026/12 December/2026-12-03.md", "## 09:14\nCoffee")
        .unwrap();
    vault.write("People/Ana Ruiz.md", "# Ana").unwrap();
    vault.write("Books/Index.md", "# Books").unwrap();

    let top: Vec<_> = vault
        .list("")
        .unwrap()
        .into_iter()
        .map(|e| e.name)
        .collect();
    assert_eq!(top, ["Books", "Diary", "People"]);

    vault.remove("Books").unwrap();
    assert!(!vault.exists("Books/Index.md").unwrap());
    assert_eq!(vault.read("People/Ana Ruiz.md").unwrap(), "# Ana");
}

#[test]
fn music_folder_scan_ignores_other_files() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::write(dir.path().join("a.mp3"), "").unwrap();
    std::fs::write(dir.path().join("notes.txt"), "").unwrap();
    assert_eq!(find_audio_files(dir.path()).unwrap().len(), 1);
}
