# Keys and commands

LifeHQ can be used entirely from the keyboard. It follows Neovim: if you use Vim, it should feel familiar. If you don't, turn **Vim mode** off in **Settings → Editor** and every shortcut becomes a **Ctrl** shortcut.

## The cheatsheet

- **Vim mode:** press **Space** (the _leader_ key). A panel at the bottom lists what you can press next. Press **Esc** to cancel. **Space ?** shows every key.
- **Vim mode off:** press **Ctrl+/** to see every shortcut.

## Most used keys

| What                  | Vim mode          | Vim mode off        |
| --------------------- | ----------------- | ------------------- |
| Find a note           | Space Space       | Ctrl+P              |
| Command line          | `:`               | Ctrl+Shift+P        |
| Today's diary         | Space d d         | Ctrl+D              |
| Next / previous day   | Space d n / d p   |                     |
| Stamp the time        | Space d t, Ctrl+T | Ctrl+T              |
| Save / close tab      | Space w / Space q | Ctrl+S / Ctrl+W     |
| Next / previous tab   | Space b n / b p   | Ctrl+Tab            |
| Split right / below   | Space v / Space h | Ctrl+\ / Ctrl+Alt+\ |
| Move between windows  | Ctrl+arrows       | Ctrl+Alt+arrows     |
| Jump anywhere (flash) | `s`, then a label | Ctrl+J              |
| Search in the note    | `/`               | Ctrl+F              |
| Toggle the sidebar    | Space e           | Ctrl+B              |
| Tasks / Dashboard     | Space a t / a d   | Ctrl+Shift+T / D    |
| Graph / local graph   | Space a g / a l   | Ctrl+Shift+G        |
| Timetable / Hobbies   | Space a p / a y   |                     |
| Map                   | Space a w         |                     |
| Project board         | Space a b         |                     |
| Music                 | Space a m         | Ctrl+Shift+M        |
| Settings              | Space a s         | Ctrl+,              |
| Dismiss messages      | Ctrl+K            | Ctrl+K              |

Every other Vim motion (`hjkl`, `w`, `ciw`, `dd`, `.`, macros…) works inside notes as usual.

## Flash: jump anywhere

Press `s` and type one or two letters of where you want to go. Every match on screen gets a red label; press the label to jump there. `S` labels every heading, list item and paragraph at once. `/` searches with labels too: **Enter** goes to the next match, **Ctrl+S** hides the labels, and `n` / `N` repeat the search.

## The command line

Press `:` to open it. As you type, it suggests commands; **Tab** completes. Useful ones:

| Command                     | Does                                       |
| --------------------------- | ------------------------------------------ |
| `:e Name`                   | Open a note, or create it                  |
| `:vs Name` / `:sp Name`     | Open a note in a split                     |
| `:w`, `:q`, `:wq`, `:only`  | Save, close the tab, both, keep one window |
| `:Today`, `:Today +1`       | Today's diary, or another day              |
| `:Tasks`, `:Dashboard`      | Open a place in the app                    |
| `:Timetable`, `:Hobbies`    | The planner's pages ([Planner](Planner))   |
| `:Plan`                     | Plan the week again now                    |
| `:Map`, `:Place Name`       | The map; make or open a place note         |
| `:Contact Name`             | Make or open a contact                     |
| `:set novim`, `:set rnu`    | Change settings                            |
| `:Banner https://…`         | Give the note a banner picture             |
| `:Rename New name`          | Rename the note; links to it follow        |
| `:Move Folder`              | Move the note into a folder                |
| `:Delete`, `:Delete!`       | Delete the note (`!` does not ask)         |
| `:mkdir Folder`             | Make a folder                              |
| `:Graph`                    | Open the graph of your notes               |
| `:Board`, `:Board Name`     | A project's board ([GitHub](GitHub))       |
| `:GitHub`, `:GitHub!`       | GitHub settings; read GitHub now           |
| `:map <leader>x view.tasks` | Make your own shortcut                     |

Anything else (`:%s/old/new/g`, `:12`, `:sort`) goes to Vim in the open note.

**Search:** if you type without `:` first, the same box searches your notes. Each result shows its folder and its first lines. **Enter** opens it, **Ctrl+Enter** opens it in a split. If nothing matches, **Enter** creates the note.

Press **Esc** to close the box straight away.

## Change the keys

**Settings → Keymaps** lists every action. Type new keys in the Neovim style (`<leader>ff`, `<C-p>`, `<C-S-p>`), separate several with commas, or leave a box empty to remove a key. Your keys are saved in the vault, in `.lifehq/settings.json`.
