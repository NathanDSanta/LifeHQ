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
npm run format:check        # Prettier
cargo test --workspace      # Rust tests
cargo test --manifest-path server/Cargo.toml   # the server
```

## How the code is organised

| Folder                         | What lives there                                                                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `crates/lifehq-core`           | Rust with no UI: safe vault file access, the music folder scan, encryption, backups, sync, the server client, address search, Google Calendar and GitHub calls. |
| `src-tauri`                    | Rust: the desktop shell (windows, tray, commands, pop-out dashboards, sign-ins). Thin wrappers over `lifehq-core`.                                              |
| `server`                       | The optional LifeHQ server, its own Cargo workspace, with its Docker files.                                                                                     |
| `src/lib/vault`                | TypeScript: notes, links, diary, folder indexes, tasks. Pure logic, fully tested.                                                                               |
| `src/lib/fs`                   | The `FileStore` interface, with a desktop and an in-memory version.                                                                                             |
| `src/lib/editor`, `keys`       | CodeMirror with Vim, live preview, flash jumps; the keymaps and the Space menu.                                                                                 |
| `src/lib/dashboard`            | Grid maths (tested), the widgets and pop-out windows.                                                                                                           |
| `src/lib/places`, `planner`    | Place notes and the map; the planner (`schedule.ts` is pure and tested) and Google Calendar.                                                                    |
| `src/lib/projects`, `github`   | Projects, task states and how tasks move (pure, tested); GitHub sync and repository notes.                                                                      |
| `src/lib/graph`, `sync`        | The graph view; the sync and backup settings.                                                                                                                   |
| `src/lib/views`, `notes`, `ui` | One Svelte component per page, the cards at the top of notes, and shared UI.                                                                                    |

The browser preview (`npm run dev`) runs on a demo vault from `src/lib/app/demo.ts`. It also has a pretend Google Calendar and a pretend GitHub, so every page can be tried without signing in to anything.

## Branches and releases

- Work happens on `develop` through pull requests. CI runs format, type and unit checks (fast, no full build).
- `main` only gets working code. A pull request from `develop` to `main` is a release: the Release workflow runs every test on Linux and Windows, builds installers and publishes `vX.Y.Z` on the Releases page. It then sends screenshots, links and the PDF guide to Telegram. To send that announcement again for a version that is already released, put `[announce]` in the merge commit's message.
- Versions follow [Semantic Versioning](https://semver.org); commits follow [Conventional Commits](https://www.conventionalcommits.org); changes are listed in `CHANGELOG.md` ([Keep a Changelog](https://keepachangelog.com)).
- The website lives in `website/` and is published to the `gh-pages` branch by a workflow. These guides live in `wiki/` and are copied to the GitHub wiki by a workflow.
