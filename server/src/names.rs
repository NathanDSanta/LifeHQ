//! Ids and file names that come from the URL. Strict, so nothing can point outside /data.

/// Vault, group, device and pair ids: 1–64 letters, digits, `-` or `_`.
pub fn valid_id(id: &str) -> bool {
    (1..=64).contains(&id.len())
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// Backup file names: like `2026-12-09T18-00-00Z.lhqbackup`.
pub fn valid_backup_name(name: &str) -> bool {
    (12..=128).contains(&name.len())
        && name.ends_with(".lhqbackup")
        && !name.starts_with('.')
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ids_are_plain() {
        assert!(valid_id("a1b2-c3_d4"));
        assert!(!valid_id(""));
        assert!(!valid_id("../etc"));
        assert!(!valid_id("a/b"));
        assert!(!valid_id(&"x".repeat(65)));
    }

    #[test]
    fn backup_names_stay_in_their_folder() {
        assert!(valid_backup_name("2026-12-09T18-00-00Z.lhqbackup"));
        assert!(!valid_backup_name("../2026.lhqbackup"));
        assert!(!valid_backup_name(".hidden.lhqbackup"));
        assert!(!valid_backup_name("notes.zip"));
        assert!(!valid_backup_name("a b.lhqbackup"));
    }
}
