use std::collections::HashMap;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::Serialize;

use crate::{Error, Result};

/// A file or folder, with its path relative to the vault root using `/`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub path: String,
    pub name: String,
    pub is_dir: bool,
}

/// The vault folder. All operations take paths relative to its root.
#[derive(Debug, Clone)]
pub struct Vault {
    root: PathBuf,
}

impl Vault {
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    /// Turns a relative vault path into a real path, refusing `..` and absolute paths.
    pub fn resolve(&self, rel: &str) -> Result<PathBuf> {
        let mut out = self.root.clone();
        for part in Path::new(rel).components() {
            match part {
                Component::Normal(p) => out.push(p),
                Component::CurDir => {}
                _ => return Err(Error::OutsideVault(rel.to_string())),
            }
        }
        Ok(out)
    }

    /// Children of a folder: folders first, then files, each sorted by name.
    pub fn list(&self, dir: &str) -> Result<Vec<Entry>> {
        let path = self.resolve(dir)?;
        if !path.exists() {
            return Ok(Vec::new());
        }
        let mut entries = Vec::new();
        for item in fs::read_dir(path)? {
            let item = item?;
            let name = item.file_name().to_string_lossy().into_owned();
            entries.push(Entry {
                path: join(dir, &name),
                name,
                is_dir: item.file_type()?.is_dir(),
            });
        }
        entries.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then(a.name.cmp(&b.name)));
        Ok(entries)
    }

    /// When each note was made, in milliseconds since 1970, as far as its file tells. A
    /// copied file is new but keeps its last change, so the earlier of the two is used.
    pub fn times(&self) -> Result<HashMap<String, u64>> {
        let mut times = HashMap::new();
        let mut folders = vec![String::new()];
        while let Some(folder) = folders.pop() {
            for entry in self.list(&folder)? {
                if entry.name.starts_with('.') {
                    continue;
                }
                if entry.is_dir {
                    folders.push(entry.path);
                } else if entry.name.ends_with(".md") {
                    let about = fs::metadata(self.resolve(&entry.path)?)?;
                    let made = [about.created().ok(), about.modified().ok()]
                        .into_iter()
                        .flatten()
                        .min()
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok());
                    if let Some(made) = made {
                        times.insert(entry.path, made.as_millis() as u64);
                    }
                }
            }
        }
        Ok(times)
    }

    pub fn read(&self, rel: &str) -> Result<String> {
        Ok(fs::read_to_string(self.resolve(rel)?)?)
    }

    /// Writes a file, creating any missing parent folders.
    pub fn write(&self, rel: &str, content: &str) -> Result<()> {
        let path = self.resolve(rel)?;
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        Ok(fs::write(path, content)?)
    }

    pub fn read_bytes(&self, rel: &str) -> Result<Vec<u8>> {
        Ok(fs::read(self.resolve(rel)?)?)
    }

    /// Like [`Vault::write`], for binary files such as pictures.
    pub fn write_bytes(&self, rel: &str, bytes: &[u8]) -> Result<()> {
        let path = self.resolve(rel)?;
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        Ok(fs::write(path, bytes)?)
    }

    pub fn remove(&self, rel: &str) -> Result<()> {
        let path = self.resolve(rel)?;
        if path == self.root {
            return Err(Error::OutsideVault(rel.to_string()));
        }
        if path.is_dir() {
            fs::remove_dir_all(path)?;
        } else if path.exists() {
            fs::remove_file(path)?;
        }
        Ok(())
    }

    pub fn exists(&self, rel: &str) -> Result<bool> {
        Ok(self.resolve(rel)?.exists())
    }

    /// Moves or renames a file or folder. Refuses to overwrite, so nothing is lost by accident.
    pub fn rename(&self, from: &str, to: &str) -> Result<()> {
        let source = self.resolve(from)?;
        let target = self.resolve(to)?;
        if source == self.root || target == self.root {
            return Err(Error::OutsideVault(from.to_string()));
        }
        if target.exists() {
            return Err(Error::AlreadyExists(to.to_string()));
        }
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)?;
        }
        Ok(fs::rename(source, target)?)
    }

    /// Creates a folder (and its parents). Empty folders are fine: they show in the sidebar.
    pub fn create_dir(&self, rel: &str) -> Result<()> {
        Ok(fs::create_dir_all(self.resolve(rel)?)?)
    }
}

fn join(dir: &str, name: &str) -> String {
    let dir = dir.trim_matches('/');
    if dir.is_empty() {
        name.to_string()
    } else {
        format!("{dir}/{name}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_vault() -> (tempfile::TempDir, Vault) {
        let dir = tempfile::tempdir().unwrap();
        let vault = Vault::new(dir.path());
        (dir, vault)
    }

    #[test]
    fn writes_into_new_folders_and_reads_back() {
        let (_dir, vault) = temp_vault();
        vault.write("Diary/2026/a.md", "hello").unwrap();
        assert_eq!(vault.read("Diary/2026/a.md").unwrap(), "hello");
        assert!(vault.exists("Diary/2026").unwrap());
    }

    #[test]
    fn tells_when_notes_were_made() {
        let (dir, vault) = temp_vault();
        vault.write("A/old.md", "").unwrap();
        vault.write("new.md", "").unwrap();
        vault.write("picture.png", "").unwrap();
        vault.write(".trash/gone.md", "").unwrap();
        let long_ago = UNIX_EPOCH + std::time::Duration::from_secs(1_000);
        let old = fs::File::options()
            .write(true)
            .open(dir.path().join("A/old.md"))
            .unwrap();
        old.set_modified(long_ago).unwrap();
        let times = vault.times().unwrap();
        assert_eq!(times.len(), 2);
        assert_eq!(times["A/old.md"], 1_000_000);
        assert!(times["new.md"] > times["A/old.md"]);
    }

    #[test]
    fn lists_folders_first_with_relative_paths() {
        let (_dir, vault) = temp_vault();
        vault.write("b.md", "").unwrap();
        vault.write("A/x.md", "").unwrap();
        let names: Vec<_> = vault
            .list("")
            .unwrap()
            .into_iter()
            .map(|e| e.path)
            .collect();
        assert_eq!(names, ["A", "b.md"]);
        assert_eq!(vault.list("A").unwrap()[0].path, "A/x.md");
    }

    #[test]
    fn refuses_paths_that_escape_the_vault() {
        let (_dir, vault) = temp_vault();
        assert!(vault.read("../secret").is_err());
        assert!(vault.write("/etc/passwd", "").is_err());
        assert!(vault.remove("").is_err());
    }

    #[test]
    fn binary_files_round_trip() {
        let (_dir, vault) = temp_vault();
        vault
            .write_bytes(".lifehq/maps/room.glb", &[0, 159, 146, 150])
            .unwrap();
        assert_eq!(
            vault.read_bytes(".lifehq/maps/room.glb").unwrap(),
            [0, 159, 146, 150]
        );
    }

    #[test]
    fn renames_files_and_folders_without_overwriting() {
        let (_dir, vault) = temp_vault();
        vault.write("Ideas/a.md", "one").unwrap();
        vault.write("b.md", "two").unwrap();
        vault.rename("Ideas/a.md", "Projects/a.md").unwrap();
        assert_eq!(vault.read("Projects/a.md").unwrap(), "one");
        assert!(vault.rename("b.md", "Projects/a.md").is_err());
        vault.rename("Projects", "Work").unwrap();
        assert!(vault.exists("Work/a.md").unwrap());
        assert!(vault.rename("Work", "").is_err());
    }

    #[test]
    fn creates_empty_folders() {
        let (_dir, vault) = temp_vault();
        vault.create_dir("New folder/Inner").unwrap();
        assert!(vault.list("New folder").unwrap()[0].is_dir);
    }

    #[test]
    fn missing_folder_lists_as_empty() {
        let (_dir, vault) = temp_vault();
        assert!(vault.list("Nope").unwrap().is_empty());
    }
}
