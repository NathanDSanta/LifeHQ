# GitHub

LifeHQ connects to GitHub as a **GitHub App** that you make once and install only on the repositories you choose. It doesn't use a personal token. Once it's connected:

- every repository it can read gets a **note** with its main details, kept up to date
- a **project** can follow a repository; its tasks get ids (`LIF-3`) and **move on their own** as you commit and as pull requests open and merge
- one pull request can finish **several tasks**
- **screenshots in pull requests** are saved in the repository's **gallery**
- the **local copies** of your repositories stay up to date in the background

LifeHQ only **reads** GitHub. It never pushes, comments or changes anything there.

## Keep your local copies up to date

This works on its own, without the GitHub App: it uses the `git` on your computer and the access it already has.

**Settings → GitHub → Local copies → Choose…** and pick the folder your repositories are in (LifeHQ looks up to three folders deep). While LifeHQ runs, in the window or the tray, it then updates every one of them at start and every 15 minutes:

- It **fetches** what's new and drops branches that are gone from GitHub.
- The branch you're on **moves forward** when nothing of yours is in the way. Your main branch does too, while you work on another one.
- With changes you haven't committed, or commits you haven't pushed, the copy is **left exactly as it is**, and a message tells you.

It never merges, rebases, stashes, pushes or asks for a password. If a repository needs one, set up an SSH key or Git's credential helper first; until then it says _Not updated_ and why.

**Projects** shows how each copy stands: how many commits behind, what's left to push. Right-click one to update it now, open its folder, or stop updating it.

## Make your GitHub App

This takes about 5 minutes and is only needed once. The app is yours: nobody else's server is involved, and it can only see what you install it on.

1. Open **GitHub → Settings → Developer settings → GitHub Apps → New GitHub App** (or go to <https://github.com/settings/apps/new>).
2. **GitHub App name**: anything that isn't taken, like `My LifeHQ`.
3. **Homepage URL**: `https://nathandsanta.github.io/LifeHQ/` (any address works).
4. **Callback URL**: leave it empty. Leave **Expire user authorization tokens** ticked.
5. Tick **Enable Device Flow**. This is what lets LifeHQ sign in without a password or a secret.
6. **Webhook**: untick **Active**. LifeHQ asks GitHub every few minutes instead.
7. **Permissions → Repository permissions**:
   - **Contents**: Read-only (for commits, branches and releases)
   - **Pull requests**: Read-only
   - **Metadata**: Read-only (GitHub adds it by itself)

   Leave everything else at **No access**.

8. **Where can this GitHub App be installed?**: **Only on this account**.
9. Press **Create GitHub App**. You don't need a client secret or a private key: don't generate them.
10. On the app's page, copy the **Client ID** (it starts with `Iv23li`). Also note the app's name as it shows in its public address, `github.com/apps/<name>`.

Then, in LifeHQ:

1. **Settings → GitHub**: paste the **Client ID** and the **app name**.
2. Press **Install on repositories** and choose the repositories LifeHQ may read. You can change the list any time from the same button.
3. Press **Sign in**. LifeHQ shows a code and opens `github.com/login/device`: type the code there and press **Authorize**.

That's it. LifeHQ reads GitHub straight away and then every 5 minutes. **Read now** does it at once.

## Repository notes

Each repository gets a note in the **GitHub** folder (Settings → GitHub → **Repository notes** changes the folder). It's named after the repository, or `<name> repo` when a note already has that name, which is usually the project.

The grey line under its name shows the language, stars, latest release and last push. Click it for the description, the projects that follow it, open and recently merged pull requests with the tasks they name, and the latest commits.

These details are saved in the note's properties (`description`, `language`, `stars`, `release`, `pushed` and so on), so they work in searches and dashboards too. LifeHQ only changes those properties: anything you write in the note is yours. You can move or rename the note, and it keeps being updated.

## Projects and their repository

A project is a note with `type: project` (**Projects → New project** makes one). Click the grey line under its name to set:

- **Task key**: 2 to 10 letters or digits, like `LIF`. Its tasks get ids: `LIF-1`, `LIF-2`…
- **GitHub**: the repository it follows, chosen from the ones the app can read.
- **Status**, and **Each week**: the time the [planner](Planner) gives it.

```markdown
---
type: project
key: LIF
repo: me/tidepool
---

- [x] Read the tide tables LIF-1
- [/] Saved spots LIF-3
- [ ] Map of swimming spots LIF-4
```

A project's tasks are the tasks in its note, tasks anywhere that link to it (`[[Tidepool]]`), and tasks anywhere that carry one of its ids. A new task without an id gets the next free one when LifeHQ next reads GitHub (never in the note you're typing in).

## How tasks move

Name a task's id in a **commit message**, a **branch name** (`lif-4-map`), or a pull request's **title** or **description**, and LifeHQ follows it. Upper or lower case doesn't matter.

A pull request can name **as many tasks as you like**: `Closes LIF-4, LIF-5 and LIF-6`. Or go the other way and write the pull request on the task: `- [ ] Map view #41`, or paste its link.

Each **state** a task can be in is tied to what happens on GitHub. By default:

| State        | In the box | Moves there when…                                           |
| ------------ | ---------- | ----------------------------------------------------------- |
| To do        | `[ ]`      | (nothing yet)                                               |
| In progress  | `[/]`      | a commit or branch names it, a draft pull request names it, |
|              |            | or its pull request is closed without merging               |
| Verification | `[v]`      | a pull request that names it is open                        |
| Done         | `[x]`      | its pull request is merged                                  |
| Cancelled    | `[-]`      | never moves                                                 |

**Settings → GitHub → Task states** lets you rename them, add your own (each one is a character for the box), reorder them, and choose what moves tasks to each.

The rules:

- When several things name a task, the strongest wins: merged, then open, then draft, then closed, then commits.
- Tasks only move **forward** on their own. A pull request closed without merging is the one thing that moves a task back.
- Each event moves a task **once**. If you move a task back yourself, the same pull request won't move it again; a new event (it gets merged, say) will.
- Only **one computer** moves tasks, so two computers that sync don't both do it: the first one that signs in. Turn **This computer moves tasks** on in another computer's Settings → GitHub to hand the job over.
- A notification tells you what moved: _LIF-4 is now done: PR #41 merged_.

The planner skips tasks that are in **Verification** or a later state: they're waiting on a review, not on you.

## The board

Click a project on the **Projects** page (or **Board** under its name in its note) to see its tasks in a column for each state, with their id, due date, priority, pull requests (green open, grey draft, blue merged, red closed) and commits. Drag a card to another column to move it, click it to open the task in its note, or right-click it for its day, priority and length. **Add a task** at the end of the first column gives it the next id.

## Gallery

Screenshots in a pull request's description are saved in the repository's gallery, at the bottom of its note and of the project's note, and in `Attachments/GitHub/<repository>/`. They're named after the day the pull request opened (`2026-12-16 PR 41-1.png`), so the newest come first, and each shows its pull request number.

- Pictures in private repositories are saved too. GitHub only lets them be downloaded for a few minutes, which is why LifeHQ saves them as soon as it sees them instead of linking to them.
- If a description changes, its pictures are read again.
- Up to 12 pictures per pull request, of up to 15 MB each.
- **+** adds your own; on a project, a picture can become its cover.

The gallery syncs with your vault like any other file.

## Privacy

- The sign-in stays on **this computer**, in LifeHQ's settings folder (`github.json`, readable by your user only). It isn't in the vault and doesn't sync: sign in on each computer.
- GitHub's sign-in lasts 8 hours and LifeHQ renews it by itself for up to 6 months; after that, sign in again.
- LifeHQ asks GitHub only for what changed (GitHub doesn't count unchanged answers against your limit), and pull requests only for repositories a project follows.
- **Sign out** forgets the sign-in on this computer. To take LifeHQ's access away completely, revoke it at **GitHub → Settings → Applications → Authorized GitHub Apps**, or uninstall the app.
