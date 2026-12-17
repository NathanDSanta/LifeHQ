<p align="center"><img src="assets/logo.svg" width="128" alt="LifeHQ logo"></p>

<h1 align="center">LifeHQ</h1>

<p align="center">Your life's headquarters: a diary, notes and tasks in plain Markdown files,<br>
a planner that fits your week around your timetable, your places on a map and your GitHub projects on a board.</p>

<p align="center">
  <a href="https://github.com/NathanDSanta/LifeHQ/releases">Download</a> ·
  <a href="https://nathandsanta.github.io/LifeHQ/">Website</a> ·
  <a href="https://github.com/NathanDSanta/LifeHQ/wiki">Guides</a>
</p>

<p align="center"><img src="website/img/dashboard.webp" width="720" alt="The LifeHQ dashboard: clock, today's diary, tasks, calendar, music and notes"></p>

## What it does

- **Plain files.** Every note is a Markdown file in a folder you choose. Obsidian opens it too.
- **Diary.** Press <kbd>Ctrl</kbd>+<kbd>T</kbd> as you start writing to stamp the time.
- **Links, graph and folder indexes.** `[[Link]]` notes together and see them all on a graph; switch on _Index_ for any folder to give it an `Index.md` that lists what's inside.
- **Tasks and contacts.** Any `- [ ]` in any note is a task; a contact note keeps a person's picture, birthday and your stories together.
- **Keyboard-first.** Vim keys, a Space menu that shows what you can press next, and a command line. Or plain Ctrl shortcuts.
- **Dashboards.** Resizable widgets on a grid; pop one out to keep it fullscreen on another screen.
- **Planner.** A timetable for this week and the next, around your Google Calendar: tasks before they're due, hobbies and projects by the hour each week, and getting ready and the trip around your classes. It keeps a LifeHQ calendar in your Google Calendar.
- **Places and a map.** Place notes with pictures and how you get there, pinned on an OpenStreetMap map with a preview of each.
- **GitHub.** Notes for your repositories, and project tasks that move on a board as you commit and as pull requests open and merge, with their screenshots in a gallery.
- **Music.** Local files and YouTube Music (your own account, so Premium works).
- **Sync and backups.** Your computers sync with each other directly, end-to-end encrypted. Backups are single encrypted files you can keep anywhere.
- **Your own server, if you want one.** [`server/`](server/README.md) is a tiny self-hosted service (Docker or a single binary) that keeps encrypted backups and helps your devices sync. It can't read your notes.

Runs on Linux (tested on CachyOS with niri, and Manjaro) and Windows. The [guides](https://github.com/NathanDSanta/LifeHQ/wiki) explain everything step by step, and there's a [4-page PDF guide](website/LifeHQ-guide.pdf).

## Credits

- Folder and note icons: [Lucide](https://lucide.dev), ISC licence.
- Map: [MapLibre GL JS](https://maplibre.org) (BSD-3-Clause) showing [OpenFreeMap](https://openfreemap.org) tiles; map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), tiles schema © OpenMapTiles.
- Address search: [Nominatim](https://nominatim.org) on OpenStreetMap's server, used within its [usage policy](https://operations.osmfoundation.org/policies/nominatim/).

## License

MIT
