# Troubleshooting

## The window is blank or white on Linux (Wayland, NVIDIA)

WebKitGTK sometimes fails with NVIDIA drivers on Wayland compositors such as niri. Start LifeHQ with:

```sh
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./LifeHQ_*.AppImage
```

If that fixes it, put the variable in your `.desktop` file's `Exec=` line (`Exec=env WEBKIT_DISABLE_DMABUF_RENDERER=1 /path/to/LifeHQ_amd64.AppImage`), or in niri's `environment { }` block.

## The map stays grey

The map's tiles come from OpenFreeMap over the internet. If the map stays grey, check your connection, and that a firewall or ad blocker isn't stopping `tiles.openfreemap.org`. Your places and their previews still work offline; only the map picture needs the internet. Address search needs it too (`nominatim.openstreetmap.org`).

## Google Calendar doesn't connect

- **"Access blocked" or "app not verified"**: in the Google Cloud console, add your Google account as a **test user** of your sign-in client, or publish the app. The [Your week](Planner) page has every step.
- **Signed out every 7 days**: Google does that while the app is still in _Testing_. Press **Publish app** in the Google Auth Platform.
- **The browser says it can't reach the page after you sign in**: LifeHQ waits 5 minutes for Google's answer on your computer. Press **Connect** again and finish within that time.

## GitHub doesn't sign in, or tasks don't move

- **"The GitHub App doesn't allow device sign-in"**: on your GitHub App's page, tick **Enable Device Flow**.
- **A repository is missing**: the app isn't installed on it. Press **Install on repositories** in **Settings → GitHub** and add it.
- **Tasks don't move**: the project needs a `key:` and a `repo:`, and the commit or pull request has to name the task's id (`LIF-3`). Only one computer moves tasks: check **This computer moves tasks** on the one you want. LifeHQ reads GitHub every 5 minutes; **Read now** does it at once.

## A local repository isn't updated

**Projects** (or **Settings → GitHub**) says why next to its name. The usual reasons:

- **Uncommitted changes or commits to push**: LifeHQ leaves the copy alone on purpose. Commit, push or pull it yourself.
- **Not updated: could not read Username** (or _Permission denied_): Git has no saved access for it. Run `git fetch` in that folder once in a terminal; if it asks for a password there, set up an SSH key or a credential helper.
- **Git isn't installed on this computer**: install Git and start LifeHQ again.

See [GitHub](GitHub) for the whole setup.

## Google sign-in for YouTube Music is blocked on Linux

Google sometimes refuses sign-in from embedded browsers. LifeHQ already presents itself as a regular browser. If it still refuses:

1. Sign in to music.youtube.com once in the LifeHQ YouTube window using **"Sign in with a passkey"** or the QR code on your phone, if offered, or
2. Try again later; Google's check is not consistent.

On Windows this does not happen (it uses Microsoft Edge's engine).

## Where are my settings?

- **On this computer only**, in the app's config folder (`~/.config/io.github.nathandsanta.lifehq/` on Linux, `%APPDATA%\io.github.nathandsanta.lifehq\` on Windows):
  - `settings.json`: where your vault is
  - `device.json`: this computer's sync identity
  - `google.json` and `github.json`: the Google and GitHub sign-ins (readable by you only)
  - `popouts.json`: where your pop-out dashboards sit
  - `repos.json`: the folder with your repositories, and the ones to leave alone
- **In your vault**, in `.lifehq/`, so they travel and sync with your notes:
  - `settings.json`: theme, shortcuts, week and GitHub choices
  - `dashboards.json`, `icons.json`, `workspace.json`
  - `plan-choices.json`: what you pinned or skipped on the Week page
  - `github-tasks.json`: which GitHub events already moved which tasks
- `.lifehq/plan.json` (the planned week), `.lifehq/github.json` (what was read from GitHub) and `.lifehq/timer.json` (the running timer) are in the vault but don't sync: each computer keeps its own.

## Something else

[Open an issue](https://github.com/NathanDSanta/LifeHQ/issues/new) with what you did, what you expected and what happened. Screenshots help.
