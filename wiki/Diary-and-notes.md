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

Choose where banners show in **Settings → Editor** (every note, only diary notes and notes with a picture, or none).

## Links

Type `[[` and a note's name to link to it, e.g. `[[Ana Ruiz]]`. Show a different label with `[[Ana Ruiz|Ana]]`. Links show as coloured chips; click one to open it (Ctrl+click on the line you are editing). At the bottom of each note, **Linked from** lists every note that links to it, with the line around the link. It stays at the bottom while you scroll.

## Folder indexes (hubs)

Any folder can have an **index**: a plain `Index.md` file that lists everything inside the folder and keeps that list up to date. It makes folders show up as hubs in Obsidian's graph and gives you a page to write an introduction to the folder.

- In the **Vault** tab of the sidebar, hover a folder and click the **≡** button to turn its index on. It turns teal.
- Click it again to turn it off. If you wrote your own text in `Index.md`, LifeHQ asks before deleting it.
- The list sits between `%% Begin LifeHQ index %%` and `%% End LifeHQ index %%`. Write anything you like above or below it; LifeHQ only rewrites the part between the markers.
- A sub-folder that also has an index is linked as `[[Folder/Index|Folder]]`.

## Tasks

Write `- [ ] Something to do` in any note: a project note, today's diary, anywhere. Add `📅 2026-12-24` to give it a due date.

The **Tasks** page (the checklist icon in the top bar, or **Space a t**) is for checking, not writing: it shows what is **overdue**, what is for **today** (due today, or written in today's diary), what is **upcoming** and the rest. Ticking a box there edits the original note; click a task's note name to jump to that line.

## The sidebar

The sidebar on the left shows your vault: folders and notes, each with an icon that fits what it is (a notebook for the diary, people for contacts…). Right-click a folder or note to pick another icon, or run `:Icon heart` in a note (`:Icon!` puts the default back). **Space e** or **Ctrl+B** hides it. The tabs of the note you're in sit in the top bar, next to the diary, tasks, 3D hub and settings buttons.

## Contacts

A contact is a note in `People/` with `type: person`. Run `:Contact Ana Ruiz` to make one (or open it if it exists). The top of a contact shows:

- **Name, Birthday, Instagram and Phone** on the right. Click a value to change it; Enter saves.
- **Relationship**: a ring with a number from 0 to 10. Drag it up or down (or scroll, or use the arrow keys) to change it.
- **A picture** on the left, sized for square and vertical photos (like Instagram's). Click it to upload one, drop an image on it, or copy a picture and press Ctrl+V while the contact is open. The arrow next to their Instagram handle opens their profile.

Under the book icon you write your stories with that person, one `##` heading each. At the bottom, the **Gallery** keeps every picture you've uploaded, newest first; click one to see it big or to use it as their picture again. Pictures are saved in `Attachments/People/<name>/` in your vault.

## Quick notes

The **Quick note** widget appends a line to `Inbox.md`, to sort out later.
