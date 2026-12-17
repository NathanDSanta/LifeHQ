<p align="center"><img src="assets/logo.svg" width="128" alt="LifeHQ logo"></p>

<h1 align="center">LifeHQ</h1>

<p align="center">Your life's headquarters: a diary, notes, tasks and music in plain Markdown files,<br>
with a normal dashboard mode and a cozy isometric 3D hub you can walk around in.</p>

<p align="center">
  <a href="https://github.com/NathanDSanta/LifeHQ/releases">Download</a> ·
  <a href="https://nathandsanta.github.io/LifeHQ/">Website</a> ·
  <a href="https://github.com/NathanDSanta/LifeHQ/wiki">Guides</a>
</p>

<p align="center"><img src="website/img/hub-cabin.webp" width="720" alt="The 3D hub: a log cabin in a snowy forest"></p>

## What it does

- **Plain files.** Every note is a Markdown file in a folder you choose. Obsidian opens it too.
- **Diary.** Press <kbd>Ctrl</kbd>+<kbd>T</kbd> as you start writing to stamp the time.
- **Links and folder indexes.** `[[Link]]` notes together; switch on _Index_ for any folder to give it an `Index.md` hub.
- **Dashboard.** Resizable widgets on a grid whose rows and columns you choose.
- **Music.** Local files and YouTube Music (your own account, so Premium works).
- **Your own server, if you want one.** [`server/`](server/README.md) is a tiny self-hosted service (Docker or a single binary) that keeps encrypted backups and helps your devices sync. It can't read your notes.
- **GitHub.** Notes for your repositories, and project tasks that move on a board as you commit and as pull requests open and merge, with their screenshots in a gallery.
- **Sync and backups.** Your computers sync with each other directly, end-to-end encrypted. Backups are single encrypted files you can keep anywhere.

Runs on Linux (tested on CachyOS with niri, and Manjaro) and Windows.

## Credits

- Folder and note icons: [Lucide](https://lucide.dev), ISC licence.
- Map: [MapLibre GL JS](https://maplibre.org) (BSD-3-Clause) showing [OpenFreeMap](https://openfreemap.org) tiles; map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), tiles schema © OpenMapTiles.
- Address search: [Nominatim](https://nominatim.org) on OpenStreetMap's server, used within its [usage policy](https://operations.osmfoundation.org/policies/nominatim/).

## License

MIT
