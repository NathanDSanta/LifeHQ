import { dailyPath, dailyTemplate } from "../vault/daily";

/** Notes written into a brand new vault, so the first launch is not empty. */
export function welcomeNotes(today: Date): Record<string, string> {
  return {
    "Welcome.md": WELCOME,
    "People/Ana Ruiz.md": "---\ntype: person\nbirthday: 1999-05-14\n---\n# Ana Ruiz\n\n## Story\n",
    "Projects/LifeHQ.md":
      "---\ntype: project\n---\n# LifeHQ\n\n- [ ] Design my own room in Blender\n- [ ] Add a pet\n- [x] Install LifeHQ\n",
    [dailyPath(today)]:
      dailyTemplate(today) +
      "## 09:14\nCoffee with [[Ana Ruiz|Ana]]. She suggested a trip to Lisbon.\n\n- [ ] Book train tickets\n",
  };
}

const WELCOME = `# Welcome to LifeHQ

Everything you write is a plain Markdown file in your vault folder, so Obsidian or any text editor can open it too.

- **Diary**: press **Ctrl+T** to stamp the time when you start writing.
- **Links**: type \`[[\` and a note's name to link notes together.
- **Folder index**: right-click a folder (or use its ⋯ menu) and turn on *Index* to give it an Index.md hub.
- **Dashboard**: press *Edit* to move, resize and add widgets.
- **Hub**: switch to the 3D hub at the top right and walk to furniture to use the app like a game.

- [ ] Write my first diary entry
`;
