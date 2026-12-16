//! Deciding what to do with another device's manifest. Pure, so it is easy to test.
//!
//! Both devices run the same rules on the same two manifests, so they always agree:
//! for each file the newer version wins (ties: the larger hash), and only the device
//! holding the older version acts. If both changed a file since they last agreed, the
//! older one is kept next to it as a conflict copy, so no writing is ever lost.

use std::collections::BTreeMap;

use super::scan::{Known, Manifest, Version};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Action {
    /// Ask for the other device's version of this file.
    Fetch(String),
    /// As Fetch, but first keep ours as a conflict copy.
    FetchKeepingOurs(String),
    /// The other device deleted it: move ours to the trash.
    Delete(String),
    /// They deleted it, but we edited it since: keep ours and make it count as newer.
    Revive(String),
    /// Same content on both sides: remember that we agree.
    Agree(String),
    /// A deletion we did not know about yet, for a file we don't have either.
    Forget(String),
}

/// True when `a` should win over `b`.
pub fn newer(a: &Version, b: &Version) -> bool {
    (a.time, &a.hash) > (b.time, &b.hash)
}

pub fn plan(ours: &BTreeMap<String, Known>, theirs: &Manifest) -> Vec<Action> {
    let mut actions = Vec::new();
    for (path, remote) in theirs {
        let Some(local) = ours.get(path) else {
            actions.push(if remote.deleted {
                Action::Forget(path.clone())
            } else {
                Action::Fetch(path.clone())
            });
            continue;
        };
        let mine = &local.version;
        if mine.deleted == remote.deleted && mine.hash == remote.hash {
            if local.base != mine.hash {
                actions.push(Action::Agree(path.clone()));
            }
            continue;
        }
        if !newer(remote, mine) {
            continue; // ours wins; they will fetch it
        }
        let edited_here = !mine.deleted && local.base != mine.hash;
        let edited_there = remote.hash != local.base;
        actions.push(match (remote.deleted, mine.deleted) {
            (true, _) if edited_here => Action::Revive(path.clone()),
            (true, _) => Action::Delete(path.clone()),
            (false, false) if edited_here && edited_there => Action::FetchKeepingOurs(path.clone()),
            (false, _) => Action::Fetch(path.clone()),
        });
    }
    actions
}

/// "Notes/Plan.md" → "Notes/Plan (conflict laptop 2026-12-09).md".
pub fn conflict_name(path: &str, device: &str, day: &str) -> String {
    let (folder, file) = path.rsplit_once('/').map_or(("", path), |(f, n)| (f, n));
    let (stem, ext) = match file.rfind('.') {
        Some(dot) if dot > 0 => (&file[..dot], &file[dot..]),
        _ => (file, ""),
    };
    let name = format!("{stem} (conflict {device} {day}){ext}");
    if folder.is_empty() {
        name
    } else {
        format!("{folder}/{name}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn v(hash: &str, time: i64) -> Version {
        Version {
            hash: hash.into(),
            time,
            size: 1,
            deleted: false,
        }
    }
    fn gone(time: i64) -> Version {
        Version {
            hash: String::new(),
            time,
            size: 0,
            deleted: true,
        }
    }
    fn known(version: Version, base: &str) -> Known {
        Known {
            version,
            base: base.into(),
            disk: (0, 0),
        }
    }
    fn one(path: &str, local: Option<Known>, remote: Version) -> Vec<Action> {
        let ours: BTreeMap<_, _> = local.into_iter().map(|k| (path.to_string(), k)).collect();
        let theirs: Manifest = [(path.to_string(), remote)].into();
        plan(&ours, &theirs)
    }

    #[test]
    fn fetches_what_we_lack_and_what_is_newer() {
        assert_eq!(one("a", None, v("h1", 5)), [Action::Fetch("a".into())]);
        assert_eq!(
            one("a", Some(known(v("h1", 5), "h1")), v("h2", 9)),
            [Action::Fetch("a".into())]
        );
    }

    #[test]
    fn leaves_newer_local_versions_for_the_other_side() {
        assert!(one("a", Some(known(v("h2", 9), "h1")), v("h1", 5)).is_empty());
    }

    #[test]
    fn keeps_both_when_both_sides_edited() {
        let actions = one("a", Some(known(v("mine", 8), "base")), v("theirs", 9));
        assert_eq!(actions, [Action::FetchKeepingOurs("a".into())]);
    }

    #[test]
    fn follows_deletions_but_never_loses_an_edit() {
        assert_eq!(
            one("a", Some(known(v("h1", 5), "h1")), gone(9)),
            [Action::Delete("a".into())]
        );
        assert_eq!(
            one("a", Some(known(v("h2", 5), "h1")), gone(9)),
            [Action::Revive("a".into())]
        );
        assert_eq!(one("a", None, gone(9)), [Action::Forget("a".into())]);
    }

    #[test]
    fn notes_agreement_once() {
        assert_eq!(
            one("a", Some(known(v("h1", 5), "old")), v("h1", 7)),
            [Action::Agree("a".into())]
        );
        assert!(one("a", Some(known(v("h1", 5), "h1")), v("h1", 7)).is_empty());
    }

    #[test]
    fn both_devices_agree_on_ties() {
        let a = v("aaa", 5);
        let b = v("bbb", 5);
        assert!(newer(&b, &a) && !newer(&a, &b));
    }

    #[test]
    fn names_conflict_copies_next_to_the_note() {
        assert_eq!(
            conflict_name("Notes/Plan.md", "laptop", "2026-12-09"),
            "Notes/Plan (conflict laptop 2026-12-09).md"
        );
        assert_eq!(conflict_name("README", "pc", "d"), "README (conflict pc d)");
        assert_eq!(conflict_name(".env", "pc", "d"), ".env (conflict pc d)");
    }
}
