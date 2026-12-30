//! Keeping local clones of Git repositories up to date, with the `git` on this computer.
//!
//! Nothing of yours is ever at risk: fetching only adds what the remote has, and a branch is
//! only moved forward along its own history. With uncommitted changes, or commits that
//! aren't pushed, the clone is left as it is and says so.

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;

/// How deep below the chosen folder clones are looked for: folder/owner/name.
const DEPTH: usize = 3;
const TIMEOUT: Duration = Duration::from_secs(120);
/// One thing at a time changes clones: the background update, or you.
pub(crate) static CHANGING: Mutex<()> = Mutex::new(());

/// One clone, and how it stands next to its remote.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct LocalRepo {
    pub path: PathBuf,
    pub name: String,
    /// "owner/name" when it comes from GitHub.
    pub repo: Option<String>,
    /// None while not on a branch.
    pub branch: Option<String>,
    /// Commits the remote branch has and this one doesn't, and the other way round.
    pub behind: u32,
    pub ahead: u32,
    /// There are changes that aren't committed.
    pub dirty: bool,
    /// How many commits the last update brought in.
    pub moved: u32,
    /// Why the last update failed (offline, no access).
    pub error: Option<String>,
}

/// Every clone inside a folder (or the folder itself), without looking inside clones.
pub fn find_repos(folder: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    walk(folder, DEPTH, &mut found);
    found.sort();
    found
}

fn walk(dir: &Path, depth: usize, found: &mut Vec<PathBuf>) {
    if dir.join(".git").exists() {
        found.push(dir.to_path_buf());
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let hidden = entry.file_name().to_string_lossy().starts_with('.');
        // A link could lead anywhere, or in circles: only real folders are followed.
        let folder = entry.file_type().is_ok_and(|t| t.is_dir());
        if depth > 0 && folder && !hidden {
            walk(&entry.path(), depth - 1, found);
        }
    }
}

/// How a clone stands, from what it already knows (no network).
pub fn status(path: &Path) -> LocalRepo {
    let mut repo = LocalRepo {
        path: path.to_path_buf(),
        name: path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default(),
        ..LocalRepo::default()
    };
    repo.repo = git(path, &["remote", "get-url", "origin"])
        .ok()
        .and_then(|url| github_name(&url));
    repo.branch = git(path, &["symbolic-ref", "--quiet", "--short", "HEAD"]).ok();
    match git(path, &["status", "--porcelain"]) {
        Ok(changes) => repo.dirty = !changes.is_empty(),
        Err(error) => repo.error = Some(error),
    }
    let counts = git(
        path,
        &["rev-list", "--left-right", "--count", "HEAD...@{upstream}"],
    );
    if let Ok(counts) = counts {
        let mut numbers = counts.split_whitespace().map(|n| n.parse().unwrap_or(0));
        repo.ahead = numbers.next().unwrap_or(0);
        repo.behind = numbers.next().unwrap_or(0);
    }
    repo
}

/// Fetches, then moves the branch forward if that loses nothing.
pub fn update(path: &Path) -> LocalRepo {
    let _turn = CHANGING.lock().unwrap_or_else(|e| e.into_inner());
    let fetched = git(path, &["fetch", "--quiet", "--prune", "origin"]);
    let before = status(path);
    if let Err(error) = fetched {
        return LocalRepo {
            error: Some(error),
            ..before
        };
    }
    forward_default(path, before.branch.as_deref());
    if before.branch.is_none() || before.behind == 0 || before.ahead > 0 || before.dirty {
        return before;
    }
    match git(path, &["merge", "--quiet", "--ff-only", "@{upstream}"]) {
        Ok(_) => LocalRepo {
            moved: before.behind,
            ..status(path)
        },
        // For example a new file here that the update would overwrite: git refuses, rightly.
        Err(error) => LocalRepo {
            error: Some(error),
            ..before
        },
    }
}

/// While you work on another branch, the main one moves forward too. Without a "+" git only
/// accepts this when nothing of the local branch would be lost.
fn forward_default(path: &Path, current: Option<&str>) {
    let head = git(
        path,
        &["symbolic-ref", "--short", "refs/remotes/origin/HEAD"],
    );
    let Some(main) = head
        .ok()
        .and_then(|h| Some(h.strip_prefix("origin/")?.to_string()))
    else {
        return;
    };
    let local = format!("refs/heads/{main}");
    if current == Some(&main) || git(path, &["rev-parse", "--verify", "--quiet", &local]).is_err() {
        return;
    }
    let step = format!("refs/remotes/origin/{main}:{local}");
    let _ = git(path, &["fetch", "--quiet", ".", &step]);
}

/// "git@github.com:owner/name.git" or "https://github.com/owner/name" → "owner/name".
fn github_name(url: &str) -> Option<String> {
    let (_, rest) = url.trim().split_once("github.com")?;
    let name = rest.trim_start_matches([':', '/']).trim_end_matches('/');
    let name = name.strip_suffix(".git").unwrap_or(name);
    (name.split('/').count() == 2).then(|| name.to_string())
}

/// Runs git in a clone and returns what it printed, or the last line of its complaint. It
/// never waits for a password, runs the clone's hooks, or takes longer than two minutes.
pub(crate) fn git(path: &Path, args: &[&str]) -> Result<String, String> {
    run_git(path, args, false)
}

/// The same for something you asked for yourself: the clone's hooks run, your password
/// window may open, and it may take ten minutes.
pub(crate) fn git_asked(path: &Path, args: &[&str]) -> Result<String, String> {
    run_git(path, args, true)
}

fn run_git(path: &Path, args: &[&str], asked: bool) -> Result<String, String> {
    let mut command = Command::new("git");
    command.arg("-C").arg(path);
    if !asked {
        command
            .args(["-c", "core.hooksPath=/dev/null"])
            // No password windows either: this runs by itself, every few minutes.
            .env("GIT_ASKPASS", "")
            .env("SSH_ASKPASS_REQUIRE", "never")
            .env("GIT_OPTIONAL_LOCKS", "0");
    }
    let timeout = if asked { TIMEOUT * 5 } else { TIMEOUT };
    command
        .args(args)
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("LC_ALL", "C")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // no console window
    }
    let mut child = command.spawn().map_err(|error| match error.kind() {
        std::io::ErrorKind::NotFound => "Git isn't installed on this computer".to_string(),
        _ => error.to_string(),
    })?;
    // Read both while it runs: a full pipe would stop it for good.
    let out = reader(child.stdout.take());
    let err = reader(child.stderr.take());
    let started = Instant::now();
    let status = loop {
        match child.try_wait().map_err(|e| e.to_string())? {
            Some(status) => break status,
            None if started.elapsed() > timeout => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("Git took too long".to_string());
            }
            None => thread::sleep(Duration::from_millis(20)),
        }
    };
    let text = |thread: thread::JoinHandle<String>| thread.join().unwrap_or_default();
    if status.success() {
        return Ok(text(out).trim_end().to_string());
    }
    let complaint = text(err);
    if asked && complaint.lines().count() > 1 {
        // A hook or a refused push explains itself over several lines.
        let lines: Vec<&str> = complaint.lines().filter(|l| !l.trim().is_empty()).collect();
        return Err(lines[lines.len().saturating_sub(8)..].join("\n"));
    }
    let line = complaint.lines().rfind(|l| !l.trim().is_empty());
    Err(line
        .unwrap_or("Git failed")
        .trim_start_matches("fatal: ")
        .trim_start_matches("error: ")
        .to_string())
}

fn reader(pipe: Option<impl Read + Send + 'static>) -> thread::JoinHandle<String> {
    thread::spawn(move || {
        let mut bytes = Vec::new();
        if let Some(mut pipe) = pipe {
            let _ = pipe.read_to_end(&mut bytes);
        }
        String::from_utf8_lossy(&bytes).into_owned()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A remote, someone else's clone that pushes to it, and ours.
    struct Setup {
        dir: tempfile::TempDir,
    }

    impl Setup {
        fn new() -> Self {
            let dir = tempfile::tempdir().unwrap();
            let setup = Self { dir };
            let root = setup.dir.path();
            run(root, &["init", "-q", "--bare", "-b", "main", "remote.git"]);
            run(root, &["clone", "-q", "remote.git", "theirs"]);
            setup.push("one.txt", "one");
            run(root, &["clone", "-q", "remote.git", "code/ours"]);
            setup
        }

        fn ours(&self) -> PathBuf {
            self.dir.path().join("code/ours")
        }

        fn push(&self, file: &str, text: &str) {
            let theirs = self.dir.path().join("theirs");
            commit(&theirs, file, text);
            run(&theirs, &["push", "-q", "origin", "HEAD:main"]);
        }
    }

    fn run(dir: &Path, args: &[&str]) {
        let done = Command::new("git")
            .current_dir(dir)
            .args(["-c", "user.name=Test", "-c", "user.email=test@example.com"])
            .args(["-c", "commit.gpgsign=false"])
            .args(args)
            .output()
            .unwrap();
        assert!(done.status.success(), "git {args:?}: {done:?}");
    }

    fn commit(dir: &Path, file: &str, text: &str) {
        fs::write(dir.join(file), text).unwrap();
        run(dir, &["add", "."]);
        run(dir, &["commit", "-q", "-m", text]);
    }

    #[test]
    fn finds_clones_below_a_folder() {
        let setup = Setup::new();
        let code = setup.dir.path().join("code");
        fs::create_dir_all(code.join("ours/vendor/.git")).unwrap();
        fs::create_dir_all(code.join("not-a-clone")).unwrap();
        assert_eq!(find_repos(&code), vec![setup.ours()]);
        assert_eq!(find_repos(&setup.ours()), vec![setup.ours()]);
        assert!(find_repos(&code.join("missing")).is_empty());
    }

    #[test]
    fn brings_in_new_commits() {
        let setup = Setup::new();
        setup.push("two.txt", "two");
        setup.push("three.txt", "three");
        let repo = update(&setup.ours());
        assert_eq!((repo.moved, repo.behind, repo.error), (2, 0, None));
        assert_eq!(repo.branch.as_deref(), Some("main"));
        assert!(setup.ours().join("three.txt").exists());
        assert_eq!(update(&setup.ours()).moved, 0);
    }

    #[test]
    fn leaves_work_in_progress_alone() {
        let setup = Setup::new();
        setup.push("one.txt", "changed there");
        fs::write(setup.ours().join("one.txt"), "changed here").unwrap();
        let repo = update(&setup.ours());
        assert!(repo.dirty);
        assert_eq!((repo.behind, repo.moved), (1, 0));
        let kept = fs::read_to_string(setup.ours().join("one.txt")).unwrap();
        assert_eq!(kept, "changed here");
    }

    #[test]
    fn never_merges_over_your_own_commits() {
        let setup = Setup::new();
        commit(&setup.ours(), "mine.txt", "mine");
        setup.push("two.txt", "two");
        let repo = update(&setup.ours());
        assert_eq!((repo.ahead, repo.behind, repo.moved), (1, 1, 0));
        assert!(!setup.ours().join("two.txt").exists());
    }

    #[test]
    fn moves_main_forward_while_on_another_branch() {
        let setup = Setup::new();
        run(&setup.ours(), &["switch", "-q", "-c", "feature"]);
        setup.push("two.txt", "two");
        let repo = update(&setup.ours());
        assert_eq!(repo.branch.as_deref(), Some("feature"));
        assert!(!setup.ours().join("two.txt").exists());
        let count = git(&setup.ours(), &["rev-list", "--count", "main"]).unwrap();
        assert_eq!(count, "2");
    }

    #[test]
    fn says_why_when_the_remote_is_gone() {
        let setup = Setup::new();
        fs::remove_dir_all(setup.dir.path().join("remote.git")).unwrap();
        let repo = update(&setup.ours());
        assert!(repo.error.is_some());
        assert_eq!(repo.branch.as_deref(), Some("main"));
    }

    #[test]
    fn reads_github_names() {
        for url in [
            "git@github.com:owner/name.git",
            "https://github.com/owner/name",
            "https://github.com/owner/name.git",
            "ssh://git@github.com/owner/name.git",
        ] {
            assert_eq!(github_name(url).as_deref(), Some("owner/name"), "{url}");
        }
        assert_eq!(github_name("https://gitlab.com/owner/name"), None);
    }
}
