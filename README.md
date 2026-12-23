<p align="center"><img src="assets/logo.svg" width="128" alt="LifeHQ logo"></p>

<h1 align="center">LifeHQ</h1>

<p align="center">A quiet place to write, with your week arranged around it.<br>
Diary, notes and tasks in plain Markdown files, a week that plans itself, your places on a map and your projects on a board.</p>

<p align="center">
  <a href="https://github.com/NathanDSanta/LifeHQ/releases">Download</a> ·
  <a href="https://nathandsanta.github.io/LifeHQ/">Website</a> ·
  <a href="https://github.com/NathanDSanta/LifeHQ/wiki">Guides</a>
</p>

<p align="center"><img src="website/img/today.webp" width="720" alt="Today's page in LifeHQ: a diary entry with the times in the margin"></p>

## What it does

- **Writing first.** It opens on today's page. Times stand in the margin, a note's properties are one grey line, and everything else stays out of the way.
- **Plain files.** Every note is a Markdown file in a folder you choose. Obsidian opens it too.
- **One line for everything.** <kbd>Ctrl</kbd>+<kbd>K</kbd> finds a note, a day or anything the app can do. <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>N</kbd> turns "lab report friday 2h high" into a task.
- **Links and a graph.** `[[Link]]` notes together, rest the pointer on a link to peek at it, and see them all on a graph.
- **A week that plans itself.** Tasks before they're due, hobbies and projects by the hour, and getting ready and the trip around your classes, all around your Google Calendar. Drag anything to move it.
- **Places and a map.** Place notes with pictures and how you get there, on an OpenStreetMap map.
- **GitHub.** Project tasks move on a board as you commit and as pull requests open and merge, with their screenshots in a gallery. Your local copies are kept up to date in the background, and each repository has a page to commit, push, merge, release and look around.
- **Dashboards and music.** Widgets on a grid, fullscreen on another monitor if you like. Local files and YouTube Music (your own account, so Premium works).
- **Sync and backups.** Your computers sync with each other directly, end-to-end encrypted. Backups are single encrypted files you can keep anywhere.
- **Your own server, if you want one.** [`server/`](server/README.md) is a tiny self-hosted service (Docker or a single binary) that keeps encrypted backups and helps your devices sync. It can't read your notes.

Runs on Linux (tested on CachyOS with niri, and Manjaro) and Windows. The [guides](https://github.com/NathanDSanta/LifeHQ/wiki) explain everything step by step, and there's a [4-page PDF guide](website/LifeHQ-guide.pdf).

## Credits

- Typefaces: [Instrument Sans](https://github.com/Instrument/instrument-sans) and [Newsreader](https://github.com/productiontype/Newsreader), SIL Open Font License 1.1.
- Icons: [Lucide](https://lucide.dev), ISC licence.
- Map: [MapLibre GL JS](https://maplibre.org) (BSD-3-Clause) showing [OpenFreeMap](https://openfreemap.org) tiles; map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), tiles schema © OpenMapTiles.
- Address search: [Nominatim](https://nominatim.org) on OpenStreetMap's server, used within its [usage policy](https://operations.osmfoundation.org/policies/nominatim/).

## License

MIT
