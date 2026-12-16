# Building from source and contributing

## Tools

- [Node.js](https://nodejs.org) 22 or newer
- [Rust](https://rustup.rs) (stable)
- Linux only: WebKitGTK and friends
  - Arch, CachyOS, Manjaro: `sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module libappindicator-gtk3 librsvg xdotool`
  - Debian, Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`
- Windows: Microsoft C++ Build Tools and WebView2 (preinstalled on Windows 11)

## Run it

```sh
git clone https://github.com/NathanDSanta/LifeHQ.git
cd LifeHQ
npm install
npm run tauri dev     # the desktop app, reloads on save
npm run dev           # only the UI, in your browser, with a demo vault
```

## Test it

```sh
npm test                    # UI unit and integration tests (Vitest)
npm run check               # TypeScript and Svelte checks
cargo test --workspace      # Rust tests
```

## How the code is organised

| Folder               | What lives there                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `crates/lifehq-core` | Rust: safe vault file access, music folder scan, hub graphics settings, the hub process protocol and the game guard. No UI code. |
| `src-tauri`          | Rust: the desktop shell (windows, tray, commands, the hub process). Thin wrappers over `lifehq-core`.                            |
| `src/lib/vault`      | TypeScript: notes, links, diary, folder indexes, tasks. Pure logic, fully tested.                                                |
| `src/lib/fs`         | The `FileStore` interface, with a desktop and an in-memory version.                                                              |
| `src/lib/dashboard`  | Grid maths (tested) and the widgets.                                                                                             |
| `src/lib/hub`        | The 3D hub: stage, rooms, character, pet, input, roaming, console programs.                                                      |
| `src/lib/views`      | One Svelte component per page of the normal mode.                                                                                |

## Two processes

The desktop app starts a second copy of itself, `lifehq --hub`, the first time the hub or the companion opens. That copy only shows those two windows: the 3D code never runs in the app's process, and the hub can run at a lower priority or on the software renderer. The two talk over the hub process's stdin and stdout, one JSON message per line starting with `LHQ1 ` (`crates/lifehq-core/src/hub/relay.rs`). Window events listed there (`TO_HUB`, `TO_APP`) are passed across, so the hub and the main window can talk as if they were in one process. A test keeps those lists in step with `src/lib/hub/window/bridge.ts`. To watch the messages, run the app from a terminal: anything else the hub process prints shows there, starting with `[hub]`.

## Branches and releases

- Work happens on `develop` through pull requests. CI runs format, type and unit checks (fast, no full build).
- `main` only gets working code. A pull request from `develop` to `main` is a release: the Release workflow runs every test on Linux and Windows, builds installers and publishes `vX.Y.Z` on the Releases page. It then sends screenshots, links and the PDF guide to Telegram. To send that announcement again for a version that is already released, put `[announce]` in the merge commit's message.
- Versions follow [Semantic Versioning](https://semver.org); commits follow [Conventional Commits](https://www.conventionalcommits.org); changes are listed in `CHANGELOG.md` ([Keep a Changelog](https://keepachangelog.com)).
- The website lives in `website/` and is published to the `gh-pages` branch by a workflow. These guides live in `wiki/` and are copied to the GitHub wiki by a workflow.
