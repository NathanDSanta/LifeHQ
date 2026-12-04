use std::fs;
use std::path::Path;

use serde::Serialize;

use crate::Result;

const AUDIO_EXTENSIONS: [&str; 7] = ["mp3", "flac", "ogg", "opus", "wav", "m4a", "aac"];

/// A playable file found in a music folder.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct AudioFile {
    pub path: String,
    pub title: String,
}

/// Finds audio files in a folder and its sub-folders, sorted by path.
pub fn find_audio_files(dir: &Path) -> Result<Vec<AudioFile>> {
    let mut found = Vec::new();
    collect(dir, &mut found)?;
    found.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(found)
}

fn collect(dir: &Path, found: &mut Vec<AudioFile>) -> Result<()> {
    for item in fs::read_dir(dir)? {
        let path = item?.path();
        if path.is_dir() {
            collect(&path, found)?;
        } else if is_audio(&path) {
            found.push(AudioFile {
                title: path
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .into_owned(),
                path: path.to_string_lossy().into_owned(),
            });
        }
    }
    Ok(())
}

fn is_audio(path: &Path) -> bool {
    path.extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .is_some_and(|e| AUDIO_EXTENSIONS.contains(&e.as_str()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_audio_in_subfolders_only() {
        let dir = tempfile::tempdir().unwrap();
        fs::create_dir(dir.path().join("Album")).unwrap();
        fs::write(dir.path().join("Album/01 Song.FLAC"), "").unwrap();
        fs::write(dir.path().join("cover.jpg"), "").unwrap();
        let files = find_audio_files(dir.path()).unwrap();
        assert_eq!(files.len(), 1);
        assert_eq!(files[0].title, "01 Song");
    }
}
