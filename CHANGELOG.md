# Changelog

All notable changes to LifeHQ are listed here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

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

[Unreleased]: https://github.com/NathanDSanta/LifeHQ/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/NathanDSanta/LifeHQ/releases/tag/v0.1.0
