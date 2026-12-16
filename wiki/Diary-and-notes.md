# Diary and notes

## Diary

Each day is one file: `Diary/2026/12 December/2026-12-03.md`. It is created the first time you open that day.

| Action            | How                                          |
| ----------------- | -------------------------------------------- |
| Open today        | **Space d d** (Vim mode) or **Ctrl+D**       |
| Stamp the time    | **Ctrl+T**                                   |
| Move between days | the arrows on the banner, or **Space d n/p** |
| Fix a time        | Just edit the text: `## 21:15`               |
| Backdate an entry | `## 08:30 (written later)`                   |

Every diary page starts with a **banner**: the date, the week and day of the year, how many entries and open tasks it has, and arrows to the next and previous day.

## Writing

Notes look rendered while you write, like Obsidian: headings are big, `**bold**` is bold, `- [ ]` is a checkbox you can click. The Markdown marks come back only on the line your cursor is on. Open several notes at once as tabs, and split the window to see two side by side (see [Keys and commands](Keys-and-commands)).

## Banners

Every note can have a banner at the top. Add these lines to the note's frontmatter, or run `:Banner https://…`:

```yaml
---
banner: https://example.com/picture.jpg # or a picture in your vault: Pictures/lake.jpg
banner_icon: 🌱
---
```

Choose where banners show in **Settings → Appearance** (every note, only diary notes and notes with a picture, or none).

## Links

Type `[[` and a list of everything you can link to opens: notes first, then pictures and other files. Keep typing to narrow it (letters in order work too: `lhq` finds LifeHQ), move with the arrows or **Ctrl+N** / **Ctrl+P**, and pick with **Enter** or **Tab**. Type `#` after a note's name to link to one of its headings, e.g. `[[LifeHQ#Plans]]`. If nothing fits, the last line makes a link to a new note. Show a different label with `[[Ana Ruiz|Ana]]`. Links show as coloured chips; click one to open it (Ctrl+click on the line you are editing). At the bottom of each note, **Linked from** lists every note that links to it, with the line around the link. It stays at the bottom while you scroll.

## Folder indexes (hubs)

Any folder can have an **index**: a plain `Index.md` file that lists everything inside the folder and keeps that list up to date. It makes folders show up as hubs in Obsidian's graph and gives you a page to write an introduction to the folder.

- Right-click a folder in the sidebar and pick **Add an Index note**. A **≡** shows next to the folder.
- Click the **≡** (or right-click → **Remove the Index note**) to turn it off. If you wrote your own text in `Index.md`, LifeHQ asks before deleting it.
- The list sits between `%% Begin LifeHQ index %%` and `%% End LifeHQ index %%`. Write anything you like above or below it; LifeHQ only rewrites the part between the markers.
- A sub-folder that also has an index is linked as `[[Folder/Index|Folder]]`.

## Tasks

Write `- [ ] Something to do` in any note: a project note, today's diary, anywhere. Add `📅 2026-12-24` to give it a due date.

The **Tasks** page (the checklist icon in the top bar, or **Space a t**) is for checking, not writing: it shows what is **overdue**, what is for **today** (due today, or written in today's diary), what is **upcoming** and the rest. Ticking a box there edits the original note; click a task's note name to jump to that line.

## The sidebar

The sidebar on the left shows your vault under its name (double-click the name to change it, or set it in **Settings → General**). Folders and notes each have an icon that fits what they are (a notebook for the diary, people for contacts…); run `:Icon heart` in a note for another one (`:Icon!` puts the default back). Folders are coloured along one gradient, and the folders inside a folder share its colour, so related things look related. Pick the gradient (or none) in **Settings → Appearance**. **Space e** or **Ctrl+B** hides the sidebar.

Drag a note or folder onto a folder to move it there, or onto the empty space below to move it to the top. Links to it are updated for you.

## Right-click menus

Right-click shows only what you can do with the thing under the pointer:

- **A note** in the sidebar: open it to the right or below, change its icon, copy its link or path, duplicate, show it in your file manager, rename, delete.
- **A folder**: new note or folder inside it, add or remove its Index note, change its icon, rename, delete.
- **The sidebar's empty space or the vault name**: new note, new folder, collapse every folder, rename the vault.
- **A tab**: close it, close the others or those to the right, open it in a split, and the note actions above.
- **Inside a note**: on a `[[link]]`, open it (or to the right, or create the note if it does not exist yet); on a web link, open or copy it; on a task, tick it; on selected words, cut, copy, turn them into a `[[link]]` or find them in the vault; and paste.
- **A dot in the graph**: open, open to the right, show the notes around it, copy its link, rename, delete.

## Deleting and renaming

**Delete** moves a note or folder into the vault's `.trash` folder, and a message lets you **Undo** it. Empty the trash in **Settings → Danger zone**. In a note, `:Delete` does the same (`:Delete!` skips the question).

**Rename** (right-click, or `:Rename New name`) also rewrites every `[[link]]` to the note, so nothing breaks. Moving a folder fixes links that use its path.

## Graph

The **Graph** (the branching icon in the top bar, **Space a g**, or `:Graph`) draws every note as a dot and every link as a line. Dots are coloured like their top-level folder in the sidebar and grow with the number of links.

- Click a dot to open the note; **Ctrl+click** or middle-click opens it to the right.
- Drag a dot to move it, drag the background to pan, scroll to zoom, double-click the background to fit everything on screen.
- Hover a dot to light up its links. Type in **Find a note** to pick out matching notes; **Enter** opens the first.
- **Space a l** (or right-click a dot → **Local graph of this note**) shows only the notes a few links away from one note.
- Tick **Missing notes** to see links to notes that don't exist yet (as rings); click one to create it. Untick **Unlinked notes** to hide notes with no links.

Add a **Graph** widget to the dashboard for a small version.

## Contacts

A contact is a note in `People/` with `type: person`. Run `:Contact Ana Ruiz` to make one (or open it if it exists). The top of a contact shows:

- **Name, Birthday, Instagram and Phone** on the right. Click a value to change it; Enter saves.
- **Relationship**: a ring with a number from 0 to 10. Drag it up or down (or scroll, or use the arrow keys) to change it.
- **A picture** on the left, sized for square and vertical photos (like Instagram's). Click it to upload one, drop an image on it, or copy a picture and press Ctrl+V while the contact is open. The arrow next to their Instagram handle opens their profile.

Under the book icon you write your stories with that person, one `##` heading each. At the bottom, the **Gallery** keeps every picture you've uploaded, newest first; click one to see it big or to use it as their picture again. Pictures are saved in `Attachments/People/<name>/` in your vault.

## Quick notes

The **Quick note** widget appends a line to `Inbox.md`, to sort out later.
