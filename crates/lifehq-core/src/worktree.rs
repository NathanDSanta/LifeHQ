//! What you do to a clone yourself from the GitHub page: see what changed, commit, push,
//! pull, and switch branches. Each job runs because you pressed something, with your own
//! `git` and its access.
//!
//! Work isn't thrown away: discarded changes go to the stash, a branch that isn't merged
//! asks again, and a pull that would end in conflicts is undone.

use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::repos::{git, git_asked, status, CHANGING};

#[derive(Clone, Debug, Deserialize)]
#[serde(tag = "do", rename_all = "camelCase")]
pub enum Job {
    /// Files that aren't committed, and commits that aren't pushed.
    Changes,
    /// What changed in one file.
    Diff {
        file: String,
    },
    /// What one commit changed.
    Show {
        sha: String,
    },
    Commit {
        files: Vec<String>,
        message: String,
    },
    /// Takes the last commit back, keeping its changes. Only if it isn't pushed.
    Undo,
    Discard {
        files: Vec<String>,
    },
    Push,
    Pull,
    Branches,
    Switch {
        branch: String,
        create: bool,
    },
    DeleteBranch {
        branch: String,
        force: bool,
    },
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Change {
    pub file: String,
    /// "new", "changed", "deleted", "renamed" or "conflict".
    pub kind: &'static str,
    /// Its name before, when it was renamed.
    pub from: Option<String>,
}

/// A diff longer than this is cut: nobody reads it, and drawing it takes seconds.
const LONGEST: usize = 400_000;

pub fn work(path: &Path, job: Job) -> Result<Value, String> {
    let reading = matches!(
        job,
        Job::Changes | Job::Diff { .. } | Job::Show { .. } | Job::Branches
    );
    let _turn = (!reading).then(|| CHANGING.lock().unwrap_or_else(|e| e.into_inner()));
    match job {
        Job::Changes => Ok(json!({ "files": changes(path)?, "unpushed": unpushed(path) })),
        Job::Diff { file } => diff(path, &file).map(Value::from),
        Job::Show { sha } => {
            if sha.len() < 7 || !sha.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err("That isn't a commit".into());
            }
            let args = [
                "show",
                "--format=",
                "--no-color",
                "--no-ext-diff",
                "-M",
                &sha,
            ];
            git(path, &args).map(cut).map(Value::from)
        }
        Job::Commit { files, message } => commit(path, &files, &message),
        Job::Undo => {
            if unpushed(path).is_empty() {
                return Err("The last commit is already pushed".into());
            }
            git_asked(path, &["reset", "--quiet", "--soft", "HEAD~1"]).map(Value::from)
        }
        Job::Discard { files } => {
            let known = chosen(path, &files)?;
            let label = format!("Discarded in LifeHQ: {}", files.join(", "));
            let mut args = vec!["--literal-pathspecs", "stash", "push", "--quiet"];
            args.extend(["--include-untracked", "--message", &label, "--"]);
            args.extend(known.iter().map(String::as_str));
            git_asked(path, &args).map(Value::from)
        }
        Job::Push => git_asked(
            path,
            &["push", "--quiet", "--set-upstream", "origin", "HEAD"],
        )
        .map(Value::from),
        Job::Pull => pull(path),
        Job::Branches => branches(path),
        Job::Switch { branch, create } => {
            named(path, &branch)?;
            let mut args = vec!["switch", "--quiet"];
            if create {
                args.push("--create");
            }
            args.push(&branch);
            git_asked(path, &args).map(Value::from)
        }
        Job::DeleteBranch { branch, force } => {
            named(path, &branch)?;
            let how = if force { "-D" } else { "-d" };
            git_asked(path, &["branch", "--quiet", how, &branch]).map(Value::from)
        }
    }
}

/// Files that differ from the last commit.
pub fn changes(path: &Path) -> Result<Vec<Change>, String> {
    let list = git(path, &["status", "--porcelain=v1", "-z", "-uall"])?;
    let mut parts = list.split('\0').filter(|p| !p.is_empty());
    let mut found = Vec::new();
    while let Some(part) = parts.next() {
        let (Some(code), Some(file)) = (part.get(..2), part.get(3..)) else {
            continue;
        };
        let kind = match code {
            "??" => "new",
            "DD" | "AA" => "conflict",
            c if c.contains('U') => "conflict",
            c if c.contains('R') => "renamed",
            c if c.contains('D') => "deleted",
            c if c.contains('A') => "new",
            _ => "changed",
        };
        // A renamed (or copied) file is followed by the name it had.
        let from = code
            .contains(['R', 'C'])
            .then(|| parts.next().map(str::to_string))
            .flatten();
        found.push(Change {
            file: file.to_string(),
            kind,
            from,
        });
    }
    Ok(found)
}

/// The changes named, as paths for git. Nothing else can be named: not a file outside the
/// clone, not one that didn't change.
fn chosen(path: &Path, files: &[String]) -> Result<Vec<String>, String> {
    let known = changes(path)?;
    let mut found = Vec::new();
    for file in files {
        let Some(change) = known.iter().find(|c| &c.file == file) else {
            return Err(format!("{file} has no changes any more"));
        };
        found.push(change.file.clone());
        found.extend(change.from.clone());
    }
    if found.is_empty() {
        return Err("Choose at least one file".into());
    }
    Ok(found)
}

fn diff(path: &Path, file: &str) -> Result<String, String> {
    let names = chosen(path, &[file.to_string()])?;
    let mut args = vec![
        "--literal-pathspecs",
        "diff",
        "--no-color",
        "--no-ext-diff",
        "-M",
    ];
    args.extend(["HEAD", "--"]);
    args.extend(names.iter().map(String::as_str));
    match git(path, &args) {
        Ok(text) if !text.is_empty() => Ok(cut(text)),
        // A new file, or a clone without a first commit: all of it is new.
        _ => Ok(cut(whole(&path.join(file)))),
    }
}

/// A new file written as a diff.
fn whole(file: &Path) -> String {
    let link = fs::symlink_metadata(file).is_ok_and(|m| !m.is_file());
    let Ok(bytes) = fs::read(file) else {
        return String::new();
    };
    if link || bytes.len() > LONGEST || bytes.contains(&0) {
        return "Binary files differ".into();
    }
    let text = String::from_utf8_lossy(&bytes);
    let lines: Vec<String> = text.lines().map(|l| format!("+{l}")).collect();
    format!("@@ -0,0 +1,{} @@\n{}", lines.len(), lines.join("\n"))
}

fn cut(mut text: String) -> String {
    if text.len() > LONGEST {
        let end = (0..=LONGEST).rev().find(|&i| text.is_char_boundary(i));
        text.truncate(end.unwrap_or(0));
    }
    text
}

fn commit(path: &Path, files: &[String], message: &str) -> Result<Value, String> {
    if message.trim().is_empty() {
        return Err("Write what you changed first".into());
    }
    if changes(path)?.iter().any(|c| c.kind == "conflict") {
        return Err("Some files have conflicts: solve them in your editor first".into());
    }
    let names = chosen(path, files)?;
    // Files that are gone need the other command: "add" stops at a deletion already staged.
    let (here, gone): (Vec<&str>, Vec<&str>) = names
        .iter()
        .map(String::as_str)
        .partition(|name| path.join(name).symlink_metadata().is_ok());
    if !here.is_empty() {
        let add = ["--literal-pathspecs", "add", "--"];
        git_asked(path, &[&add[..], &here].concat())?;
    }
    if !gone.is_empty() {
        let rm = [
            "--literal-pathspecs",
            "rm",
            "--cached",
            "--quiet",
            "--ignore-unmatch",
            "--",
        ];
        git_asked(path, &[&rm[..], &gone].concat())?;
    }
    // Only the chosen files, whatever else was already staged.
    let mut args = vec!["--literal-pathspecs", "commit", "--quiet", "--only"];
    args.extend(["--message", message.trim(), "--"]);
    args.extend(names.iter().map(String::as_str));
    git_asked(path, &args)?;
    git(path, &["rev-parse", "HEAD"]).map(Value::from)
}

/// Fetches and joins what's new; when both sides changed the same lines, nothing happens.
fn pull(path: &Path) -> Result<Value, String> {
    git_asked(path, &["fetch", "--quiet", "--prune", "origin"])?;
    let behind = status(path).behind;
    if behind == 0 {
        return Ok(Value::from(0));
    }
    let merge = ["merge", "--quiet", "--no-edit", "@{upstream}"];
    if let Err(why) = git_asked(path, &merge) {
        // Fails when there was no merge to undo, for example over uncommitted changes.
        return Err(if git(path, &["merge", "--abort"]).is_ok() {
            "GitHub's version and yours changed the same lines, so nothing was pulled: merge them in your editor".into()
        } else {
            why
        });
    }
    Ok(Value::from(behind))
}

/// Commits of this branch that GitHub doesn't have, newest first.
fn unpushed(path: &Path) -> Vec<Value> {
    let format = "--format=%H%x1f%s%x1f%aI%x1f%an";
    let args = [
        "log",
        "--max-count=100",
        format,
        "HEAD",
        "--not",
        "--remotes=origin",
    ];
    git(path, &args)
        .unwrap_or_default()
        .lines()
        .filter_map(|line| {
            let mut parts = line.split('\u{1f}');
            Some(json!({
                "sha": parts.next()?,
                "message": parts.next()?,
                "date": parts.next()?,
                "author": parts.next()?,
            }))
        })
        .collect()
}

fn branches(path: &Path) -> Result<Value, String> {
    let format = "--format=%(HEAD)%1f%(refname:short)%1f%(upstream:track,nobracket)%1f%(upstream)%1f%(committerdate:iso-strict)%1f%(subject)";
    let args = [
        "for-each-ref",
        "--sort=-committerdate",
        format,
        "refs/heads",
    ];
    let list = git(path, &args)?;
    let rows = list.lines().filter_map(|line| {
        let parts: Vec<&str> = line.splitn(6, '\u{1f}').collect();
        let [head, name, track, upstream, date, subject] = parts[..] else {
            return None;
        };
        let count = |word: &str| {
            track
                .split(", ")
                .find_map(|t| t.strip_prefix(word)?.trim().parse::<u32>().ok())
                .unwrap_or(0)
        };
        Some(json!({
            "name": name,
            "current": head == "*",
            "ahead": count("ahead"),
            "behind": count("behind"),
            "published": !upstream.is_empty() && track != "gone",
            "date": date,
            "subject": subject,
        }))
    });
    Ok(rows.collect())
}

/// A name git accepts for a branch, and can't mistake for an option.
fn named(path: &Path, branch: &str) -> Result<(), String> {
    if branch.starts_with('-') || git(path, &["check-ref-format", "--branch", branch]).is_err() {
        return Err(format!("“{branch}” can't be a branch's name"));
    }
    Ok(())
}

/// Clones a GitHub repository into a folder.
pub fn clone(folder: &Path, repo: &str, ssh: bool) -> Result<(), String> {
    let plain = |s: &str| {
        !s.is_empty()
            && !s.starts_with(['-', '.'])
            && s.bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
    };
    let (owner, name) = repo
        .split_once('/')
        .filter(|(owner, name)| plain(owner) && plain(name))
        .ok_or("That isn't a repository's name")?;
    if folder.join(name).exists() {
        return Err(format!("There is already a folder called {name}"));
    }
    let url = if ssh {
        format!("git@github.com:{owner}/{name}.git")
    } else {
        format!("https://github.com/{owner}/{name}.git")
    };
    git_asked(folder, &["clone", "--quiet", &url, name]).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn run(dir: &Path, args: &[&str]) {
        git(dir, args).unwrap_or_else(|e| panic!("git {args:?}: {e}"));
    }

    /// A remote with one commit, and a clone of it.
    fn setup() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        run(root, &["init", "-q", "--bare", "-b", "main", "remote.git"]);
        for name in ["ours", "theirs"] {
            run(root, &["clone", "-q", "remote.git", name]);
            let clone = root.join(name);
            run(&clone, &["config", "user.name", "Test"]);
            run(&clone, &["config", "user.email", "test@example.com"]);
            run(&clone, &["config", "commit.gpgsign", "false"]);
        }
        let ours = root.join("ours");
        fs::write(ours.join("one.txt"), "one\n").unwrap();
        save(&ours, &["one.txt"], "first");
        work(&ours, Job::Push).unwrap();
        (dir, ours)
    }

    fn save(path: &Path, files: &[&str], message: &str) {
        let files = files.iter().map(|f| f.to_string()).collect();
        let message = message.to_string();
        work(path, Job::Commit { files, message }).unwrap();
    }

    #[test]
    fn lists_diffs_and_commits_only_the_chosen_files() {
        let (_dir, ours) = setup();
        fs::write(ours.join("one.txt"), "two\n").unwrap();
        fs::write(ours.join("ñ new.txt"), "hello\n").unwrap();
        fs::write(ours.join("later.txt"), "later\n").unwrap();
        run(&ours, &["add", "later.txt"]);
        assert_eq!(changes(&ours).unwrap().len(), 3);
        assert!(diff(&ours, "one.txt").unwrap().contains("-one\n+two"));
        assert!(diff(&ours, "ñ new.txt").unwrap().ends_with("+hello"));
        save(&ours, &["one.txt", "ñ new.txt"], "second");
        let left = changes(&ours).unwrap();
        assert_eq!((left.len(), left[0].file.as_str()), (1, "later.txt"));
        assert_eq!(unpushed(&ours).len(), 1);
        work(&ours, Job::Undo).unwrap();
        assert_eq!(changes(&ours).unwrap().len(), 3);
        assert!(
            work(&ours, Job::Undo).is_err(),
            "the first commit is pushed"
        );
    }

    #[test]
    fn only_touches_files_that_changed() {
        let (dir, ours) = setup();
        fs::write(dir.path().join("secret.txt"), "secret").unwrap();
        assert!(diff(&ours, "../secret.txt").is_err());
        assert!(diff(&ours, "one.txt").is_err());
        let files = vec!["one.txt".to_string()];
        assert!(work(&ours, Job::Discard { files }).is_err());
    }

    #[test]
    fn commits_a_renamed_and_a_deleted_file() {
        let (_dir, ours) = setup();
        run(&ours, &["mv", "one.txt", "moved.txt"]);
        let found = changes(&ours).unwrap();
        assert_eq!(found[0].kind, "renamed");
        assert_eq!(found[0].from.as_deref(), Some("one.txt"));
        save(&ours, &["moved.txt"], "rename");
        assert!(changes(&ours).unwrap().is_empty());
        fs::remove_file(ours.join("moved.txt")).unwrap();
        save(&ours, &["moved.txt"], "delete");
        assert!(changes(&ours).unwrap().is_empty());
    }

    #[test]
    fn discarded_changes_can_be_brought_back() {
        let (_dir, ours) = setup();
        fs::write(ours.join("one.txt"), "oops\n").unwrap();
        fs::write(ours.join("new.txt"), "new\n").unwrap();
        let files = vec!["one.txt".to_string(), "new.txt".to_string()];
        work(&ours, Job::Discard { files }).unwrap();
        assert!(changes(&ours).unwrap().is_empty());
        run(&ours, &["stash", "pop", "-q"]);
        assert_eq!(changes(&ours).unwrap().len(), 2);
    }

    #[test]
    fn pulls_and_backs_out_of_conflicts() {
        let (dir, ours) = setup();
        let theirs = dir.path().join("theirs");
        run(&theirs, &["pull", "-q", "origin", "main"]);
        fs::write(theirs.join("two.txt"), "two\n").unwrap();
        save(&theirs, &["two.txt"], "theirs");
        work(&theirs, Job::Push).unwrap();
        fs::write(ours.join("mine.txt"), "mine\n").unwrap();
        save(&ours, &["mine.txt"], "mine");
        assert_eq!(work(&ours, Job::Pull).unwrap(), 1);
        assert!(ours.join("two.txt").exists());
        work(&ours, Job::Push).unwrap();

        run(&theirs, &["pull", "-q", "origin", "main"]);
        fs::write(theirs.join("one.txt"), "theirs\n").unwrap();
        save(&theirs, &["one.txt"], "clash");
        work(&theirs, Job::Push).unwrap();
        fs::write(ours.join("one.txt"), "ours\n").unwrap();
        save(&ours, &["one.txt"], "clash too");
        assert!(work(&ours, Job::Pull).unwrap_err().contains("same lines"));
        assert_eq!(fs::read_to_string(ours.join("one.txt")).unwrap(), "ours\n");
        assert!(changes(&ours).unwrap().is_empty());
    }

    #[test]
    fn makes_switches_and_deletes_branches() {
        let (_dir, ours) = setup();
        let switch = |branch: &str, create| {
            let branch = branch.to_string();
            work(&ours, Job::Switch { branch, create })
        };
        let delete = |force| {
            let branch = "fix/one".to_string();
            work(&ours, Job::DeleteBranch { branch, force })
        };
        switch("fix/one", true).unwrap();
        fs::write(ours.join("fix.txt"), "fix\n").unwrap();
        save(&ours, &["fix.txt"], "fix");
        let list = work(&ours, Job::Branches).unwrap();
        assert_eq!(list[0]["name"], "fix/one");
        assert_eq!(
            (&list[0]["current"], &list[0]["published"]),
            (&json!(true), &json!(false))
        );
        switch("main", false).unwrap();
        assert!(delete(false).is_err(), "it isn't merged");
        delete(true).unwrap();
        assert!(switch("--detach", false).is_err());
        assert!(switch("a b", true).is_err());
    }

    #[test]
    fn clones_only_repositories() {
        let dir = tempfile::tempdir().unwrap();
        for bad in ["me", "--upload-pack=x/y", "me/..", "me/a/b", "me/-x"] {
            assert!(clone(dir.path(), bad, false).is_err(), "{bad}");
        }
    }
}
