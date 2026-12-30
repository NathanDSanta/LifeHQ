# Changelog

All notable changes to LifeHQ are listed here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- **GitHub page**: every repository with its pull requests, issues, release, last push and local copy, and a tab for each one. In a repository: its README, your uncommitted changes (commit, push, pull, discard), commits with their differences, pull requests and issues (read, comment, open, close, merge), branches and releases. Making changes needs new permissions on your GitHub App; the GitHub guide says which.
- **Match a repository with a folder** anywhere on this computer, or clone it.
- **READMEs** in repository notes.
- **Projects are folders**: an overview with tasks, GitHub, time and notes, a board note, and any other notes. Single-note projects keep working and can be turned into a folder.
- **The board checks GitHub**: moving a task to a state that needs a pull request asks which one, and can open or merge it there. Starting a task offers to make its branch.
- **Timer**: asks if you're doing what your week says, and starts only if you say yes. Optional breaks, and the time you spent on each thing.
- **Pick several notes** in the sidebar with Shift+click, to drag or delete them together.
- **Delete** in the week, with the key or a button.
- **How a day felt**: a list of words in a diary note's properties. Notes from Obsidian with a `feeling` list show theirs.
- **A project's overview shows its numbers**: a chart of commits and time over four weeks, a ring of its tasks, this week's time, what's due next, open pull requests and the latest release. Tick or add tasks right there.
- **Tabs in a project**: Overview, Board, README, and GitHub with its pull requests, issues, commits, releases and branches in columns.
- **Month and year** in the calendar (the page that was called Week), and any week, past or to come. Click the title to go to a day. Google events marked "free", such as birthdays, show too; the plan still ignores them.
- **Diary names**: choose how diary notes are named, or write your own as in Obsidian, and rename the ones you have with their links.
- **Watch your notes grow**: the graph plays how your notes were made and linked, with a line to drag through time.
- **Music from other apps**: what Spotify, a browser or a video player is playing shows in LifeHQ, with its controls (Linux and Windows).
- **Instagram pictures**: a person with an Instagram name and no picture of your own gets theirs when you open the note, if Instagram allows it.

### Changed

- New diary notes are named like `Diary/2026/Dec/3rd Dec 26.md`. Notes with the old names keep working.
- The diary in the sidebar is in order of date.
- Icons move a little when you point at a button, change into each other, and turn while something is being read. The timer's figures roll.
- The dashboard is first in the sidebar, and Ctrl+1 to Ctrl+7 follow its order.
- A project opens on its overview instead of its board.

### Fixed

- Changing a property that holds a list no longer leaves its old items behind.
- Open diary pages follow a bulk rename that stops halfway.
- Dragging cards and notes didn't work in the desktop app on some systems.
- A missing permission on GitHub was reported as a used-up limit.

## [0.4.0] - 2026-12-23

### Added

- **A new interface**, built around writing. The app opens on today's page; Tasks, Week, Map, Projects and Dashboard share one named sidebar with your notes. Settings, hobbies, the graph, music and a note's properties open over what you're doing, and most actions moved from buttons to right-click menus. Buttons, ticks, menus, cards and dragged blocks respond as you use them, and hold still if your system asks for less motion.
- **Find or do** (Ctrl+K): notes, actions and days ("next friday") from one line. Ctrl+Enter opens a note beside the one you're in.
- **Add a task or a thought** (Ctrl+Shift+N): "Finish the lab report friday 2h high" becomes a task with its day, length and priority; `@project` files it in a project, Tab switches to a diary entry or a note.
- **Lighter notes**: the title renames the file as you type over it, properties are one grey line that opens a small window, diary times stand in the margin, task signs show as words, and resting the pointer on a link shows what's behind it. Clicking a day's date opens a month.
- **Rearrange the week**: drag a block to another time or stretch it, keep it there, let it move again, or skip a hobby or project for a week. Tasks without a day can be dragged on. The plan works around your choices, and they sync.
- **Projects page**: every project with its progress and next task, and the repositories none of them follow.
- **Local copies of your repositories stay up to date** (Settings → GitHub → Local copies): every 15 minutes LifeHQ fetches them and moves a branch forward when nothing of yours is in the way. Copies with uncommitted changes or unpushed commits are left alone, and it tells you.
- Right-click a task for its day, priority, length and state; back and forward (Alt+Left, Alt+Right); shortcuts set by pressing them.

### Changed

- Opening a note replaces the current one, like a link in a browser; Ctrl+click opens a new tab. Tabs show once there are two.
- New shortcuts, without a leader key. Your own changes to the old ones, and your folder colours, start again from the defaults.
- A diary page's file is made when you write in it, not when you look at it.
- A new logo.

### Removed

- **Vim mode and the command line.** The flash jumps stay, for everyone: Ctrl+J for a word, Ctrl+Alt+J for a paragraph, Ctrl+F to search.
- **Example notes** on the first run: a new folder starts empty.
- Line numbers, the banner setting and the profile.
- The **3D hub** and the **desktop companion**. They're becoming a project of their own, so LifeHQ is the notes-and-planning app alone, and the download is much smaller. Your notes aren't touched; the room, character and pets saved in your settings stay in the file, unused.

### Fixed

- Short previews (the diary widget, search results, links to a note) show a link's words instead of its address, so a place link reads "Café Le Bistrot", not `[Café Le Bistrot](geo:…)`.
- A note changed elsewhere (a ticked task, a sync) shows the change even while you're in it, and the cursor stays where it was.

## [0.3.0] - 2026-12-17

### Added

- **Places**: place notes (`:Place Name`) with a card for their kind, address, location (coordinates or a pasted Google Maps / OpenStreetMap link), how you get there from home, and a picture with a gallery. Any note can have a location, and `[name](geo:lat,lng)` links pin spots inside notes.
- **Planner** (Timetable page: top bar, Space a p, `:Timetable`): plans this week and the next around your timetable. Tasks with a due date (📅) or a day (⏳) get time before they're due (⏱ for how long, Obsidian Tasks' priority signs, `#skippable`); hobbies get their weekly time; projects (`type: project`) with `weekly:` get theirs. Getting ready and trips are added around events by kind (Uni: bus; Church: car) or by the place note they're at. What must happen goes first by priority and is squeezed in if needed; skippable things fill the rest and are listed when they don't fit. Planning again keeps the week steady.
- **Hobbies** page (Space a y, `:Hobbies`): your hobbies as cards, kept in one `Hobbies.md` note (a heading each), with weekly time, block length, priority, skippable, part of the day, days, place and project, and this week's progress.
- **Google Calendar**: with your own Google sign-in client, the planner reads the calendars you pick and keeps a **LifeHQ** calendar in step with the plan (it can only manage calendars it created). Settings → Planner also sets your day, breaks, task length and the trip kinds.
- **Map** (top bar, Space a w, `:Map`): every place on an OpenFreeMap map that follows the theme. A pin opens a Google-Maps-style preview with the picture, distance from home, address, the note's first lines, nearby places, Open note and Directions. Search filters your places as you type and finds addresses on Enter (OpenStreetMap's Nominatim, within its usage policy); right-click adds a place.

- **GitHub** (Settings → GitHub): sign in with your own GitHub App (device sign-in, no token or secret), installed only on the repositories you choose. Each repository gets a note with its main details, kept up to date, plus its open pull requests and latest commits.
- **Projects follow a repository**: a project's `key:` gives its tasks ids (`LIF-3`) and `repo:` picks the repository. Tasks named in commits, branches or pull requests move on their own, and one pull request can name several tasks. Each task state is tied to what happens on GitHub (by default: a commit or draft → In progress, open → Verification, merged → Done), forward only and once per event; Settings → GitHub edits the states and their triggers.
- **Task states**: a task's box can hold any character (`[/]` in progress, `[v]` verification, `[-]` cancelled), drawn in notes and shown on the tasks page. The planner skips tasks waiting on a review.
- **Project board** (Space a b, `:Board`): a project's tasks in a column per state, with their pull requests and commits; drag to move, add tasks with the next id.
- **Repository gallery**: screenshots in pull requests (private ones too) are saved in `Attachments/GitHub/<repository>/` and shown on the repository's and the project's notes; add your own, or make one a project's banner.

### Changed

- The hub's buttons are icons that show their name when you rest the mouse on them, and the controls hide behind a small **?** button at the bottom left.

### Fixed

- The 3D hub and the desktop companion stayed black: their process was missing commands that the notes and settings code started using in 0.2.0.
- Saving in the hub or the companion (a room, an outfit, a note) no longer stops their process, and sync picks up those changes straight away.
- Notes written in the hub show at once in the main window and in pop-out dashboards.
- The dashboard pop-out's controls had no border colour.

## [0.2.0] - 2026-12-16

### Added

- **LifeHQ server** (`server/`): a small self-hosted service for encrypted backups, finding your devices and relaying sync traffic between them. It never sees your notes. Runs with Docker compose (a 4 MB image, non-root, with a health check) or as a single Linux binary. Every release now ships the binary and a compose file that builds the image from that release's source.

- **Several dashboards**: click a dashboard's name to switch, or to make, duplicate, rename, reorder and delete dashboards. They sync with your vault (`.lifehq/dashboards.json`); the old dashboard becomes **Home**.
- **Pop-out dashboards**: open any dashboard in its own window to keep fullscreen on another screen (F11, a screen picker on Windows, macOS and X11, window rules on Wayland). The controls hide when the mouse rests; edits show in every window; notes open in the main window. Each window's size, place and fullscreen state is remembered on that computer, and open ones come back at the next start.
- Notes changed in one LifeHQ window (a task ticked on a pop-out dashboard) show at once in the others.

- **Sync** between your computers, peer to peer and end-to-end encrypted: pair with a code, find each other on the local network, by address (NetBird) or through your own server, which relays when a direct connection is impossible. Newer changes win; when both sides edited a note, both versions are kept.
- **Encrypted backups**: the whole vault in one `.lhqbackup` file (Argon2id + XChaCha20-Poly1305) to keep anywhere, saved to a folder, a file you choose, or your server; daily or weekly, keeping the newest N; restore into an empty folder on any computer.
- Settings: **Sync**, **Backups** and **Server** categories; the danger zone can leave the sync group and delete server backups.

- **Graph view** (`:Graph`, Space a g, Ctrl+Shift+G): every note as a dot coloured like its folder, every link as a line. Drag, zoom, hover to light up links, search, a local graph around one note (Space a l), missing notes as rings. Also as a dashboard widget.
- **Link suggestions**: typing `[[` lists the notes and files you can link to, `[[Note#` lists its headings, and a new note is offered when nothing fits.
- **Right-click menus** for notes, folders, the sidebar, tabs, text in a note (links, web links, tasks, selections) and graph dots, each with only the actions for that thing.
- **Delete** notes and folders (right-click or `:Delete`): they go to the vault's `.trash`, with an Undo button.
- **Rename and move** notes and folders (right-click, drag and drop, `:Rename`, `:Move`); every `[[link]]` to them is updated.
- New folders from the sidebar or `:mkdir`; duplicate a note; show a note in the file manager.
- The vault has a name, shown in the sidebar and the window title.
- Folder colours: one gradient across your folders (Aurora, Sunset, Ocean, Spectrum, accent only or none), shared with the graph.
- Settings has categories (General, Appearance, Editor, Keymaps, Desktop) with one-line hints, and a **Danger zone**: empty the trash, reset keymaps, the dashboard or the whole app, delete the vault.

- Four small, cozy rooms for the 3D hub: Bedroom, Cabin, Witch tower and Space pod, each with a bit of the outside around it (garden, snowy forest, clouds, space).
- Every room has eleven places (bed, sofa, desk, window, board, shelf, music, lamp, side table, plant, rug) with 4 to 7 pieces to pick for each, from the hub's **Room** button.
- Pets are remade as animated models: a kitten, fox and owl in several coats, and twelve cube animals. They walk, run to catch up, sit, sleep and play.
- Facial expressions (happy, laugh, surprised, sad, angry, sleepy, wink, playful) that follow what the character does, and blinking. Try them on the creator's Face page.
- A bust slider for the female body.
- Winter and autumn clothes (jackets, Christmas sweaters, a Santa suit, hats, a snowman head, pumpkin heads) and a season filter in the creator.
- Credits for every asset pack in the README.
- Folder and note icons that say what they hold, and a picker to change them (right-click, or `:Icon`).
- Contact notes (`:Contact Name`): name, birthday, Instagram, phone and a relationship dial next to their picture, stories underneath and a gallery of every picture at the bottom.
- LifeHQ draws its own title bar with minimize, maximize and close buttons.
- Leader key with a which-key style cheatsheet, keymaps after your Neovim config, remappable in settings or with `:map`.
- noice-style command line for `:` commands and note search (path and first lines shown).
- flash.nvim style jumping (`s`, `S`, `/`).
- Banners on notes; diary banners show the date, week, entries and open tasks.
- A local profile, ready for multiplayer rooms later.
- Body proportion sliders in the character creator: leg and arm length, shoulder, waist and hip width, and neck length.
- The character is remade from a real character kit: a rigged body with 34 hairstyles, 13 beards, 44 tops, 33 bottoms, 24 shoes, glasses, headwear, earrings and 81 face pictures (Decentraland avatar assets, Apache-2.0), and motion-captured animations (Quaternius, CC0).
- Character creator (hub → **Character**): a turnable live preview on a podium with poses, options shown as pictures, presets, random, undo, and save or cancel. Female or male; sliders for height, build, head size, jaw, cheeks, eyes, nose and lips; face shapes, eye shapes, make-up, 17 hairstyles, facial hair, glasses, headwear, earrings, marks, tops, bottoms and shoes, each in any colour.
- Procedural animations: breathing, blinking, looking around, walking with arm swing, sitting, sleeping on beds, waving (click your character), stretching and dancing to music.
- The 3D hub opens in its own window, sharing the vault, settings and music with the app.
- Hub graphics settings: **Full**, **Eco** (the default), **Processor** (the lightest, for gaming alongside) and **Off**, plus a quality preset (Auto, Light, Balanced, High). Open them from the hub's new graphics button, or switch the mode from the tray menu (**Hub graphics**). They are saved per computer, not in the vault.
- The hub shows its frame rate on the graphics button, and with graphics Off it keeps a still picture of the room and frees the graphics card.
- Game guard: while a game runs, the hub and the desktop companion pause (the default), draw lightly at 20 fps, or keep going, as you choose under **While a game runs** in the hub's graphics panel. Games are spotted through GameMode and Steam on Linux, and full-screen apps on Windows; the hub carries on 5 seconds after the game closes.
- Furniture opens pop-ups where you choose what is shown: now playing on the speaker, a computer and papers on the desk, pictures on the board, clock and weather, consoles and app links.
- A simple picture gallery (vault `Gallery` folder) with import; pin up to six pictures to the room's picture board.
- Sofa poses: sit, lie down, read a book, play with your pet.
- The room has a window; the sky and the lighting follow the time of day and the weather for your city or shared location.

### Changed

- **Settings** opens over the app like Obsidian's, instead of as a tab: Esc, × or a click outside closes it. Old settings tabs are dropped from saved layouts.
- **Esc** closes the command line at once (it no longer has its own normal mode).
- Sidebar icons have no tile behind them, so the names stay the focus.
- Scrolloff (9 lines) now scrolls the note's page, which also keeps popups visible near the end of a note.

- Softer hub lighting: gentler sun, brighter fill light and blurred shadows.
- Sitting and lying look relaxed (bent knee, hand on the belly, breathing) instead of a stiff frame.
- The character walks at the speed its walk animation moves, so its feet no longer slide.
- The desktop companion shows only the room, without the outside.
- Shoes that showed bare feet or nothing are fixed.
- One workspace instead of separate pages: a single top bar (logo, the open tabs, diary, tasks, 3D hub, settings, profile; search lives on its shortcut), a vault sidebar, and notes in tabs and splits.
- Notes render while you write, like Obsidian, with Vim keys (can be turned off for Ctrl shortcuts).
- Tasks page is now read-only: overdue, today, upcoming and the rest, with `📅` due dates.
- Calendar widget switches between month, week, work week and day.
- Backlinks stay at the bottom of each note with a fixed height.
- Calmer look: neutral surfaces with one accent colour, SVG icons, notes in rounded panes that use the full width, and simpler banners.
- The desktop companion shows your whole room as a floating diorama with no background, and follows changes made in the hub.
- The capsule character and blob pet are replaced by the built-in character and pets (old settings carry over).
- The main window no longer loads the 3D engine: the hub, the companion and the 2D app each load only their own code, so the app starts lighter.
- The hub and the desktop companion draw only as often as needed: in Eco 30 frames a second while you use the hub, 15 in the background and then only when something moves, and nothing while hidden or minimized.
- The 3D hub and the desktop companion run in a process of their own, a little below normal priority, so a graphics problem there cannot take your notes down and games come first. If it stops, it opens again once; a second stop within a minute leaves it closed, with a message in the app.
- **Processor** graphics really draw on the processor (the software renderer), leaving the graphics card to your games. Switching to or from it reopens the hub.

### Removed

- Hub colour schemes (skins), and Blender-made rooms, characters and pets. Saved pets become the closest new animal.

### Fixed

- The app works on Windows again: three components had file names that only differed in letter case from their state files, which Windows treats as the same file.
- The hub's **Open LifeHQ** button brings back the main window when it was closed to the tray.

## [0.1.0] - 2026-12-03

### Added

- Project skeleton: Tauri 2 desktop shell, Svelte UI, `lifehq-core` Rust crate.
- Vault basics: Markdown notes, `[[wikilinks]]`, backlinks, diary notes with Ctrl+T time stamps.
- Folder index toggle: turn any folder into a hub with a plain `Index.md`.
- Tasks from `- [ ]` checkboxes anywhere in the vault.
- CI for develop and a release workflow for main.
- Normal mode: sidebar, diary, notes, tasks, music and settings pages.
- Editable widget dashboard: move, resize, add and remove widgets; choose rows and columns.
- Music: local files and YouTube Music (your own account) with shared controls.
- 3D hub: isometric rooms (Starter room, Spaceship bridge, Mountain shelter, Gamer bedroom), skins (Neon, Cozy, Retro terminal, Sakura), capsule character and pet, keyboard/mouse/controller, roaming and seats, console pop-ups per furniture.
- Your own rooms, characters and pets from Blender (`.glb` with `lifehq` custom properties).
- Desktop companion window.
- Website, guides (wiki) and a Blender example script.

[Unreleased]: https://github.com/NathanDSanta/LifeHQ/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/NathanDSanta/LifeHQ/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/NathanDSanta/LifeHQ/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/NathanDSanta/LifeHQ/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/NathanDSanta/LifeHQ/releases/tag/v0.1.0
