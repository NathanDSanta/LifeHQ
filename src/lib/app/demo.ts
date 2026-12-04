import { dailyPath, dailyTemplate } from "../vault/daily";

/** Notes written into a brand new vault, so the first launch is not empty. */
export function welcomeNotes(today: Date): Record<string, string> {
  return {
    "Welcome.md": WELCOME,
    "People/Ana Ruiz.md":
      "---\ntype: person\nname: Ana Ruiz\nbirthday: 1999-05-14\ninstagram: @ana.ruiz\nphone:\nrelationship: 7\n---\n## How we met\nWe shared a desk at uni and never stopped talking.\n",
    "Projects/LifeHQ.md":
      "---\ntype: project\n---\n# LifeHQ\n\n- [ ] Design my own room in Blender\n- [ ] Add a pet\n- [x] Install LifeHQ\n",
    [dailyPath(today)]:
      dailyTemplate(today) +
      "## 09:14\nCoffee with [[Ana Ruiz|Ana]]. She suggested a trip to Lisbon.\n\n- [ ] Book train tickets\n",
  };
}

const WELCOME = `# Welcome to LifeHQ

Everything you write is a plain Markdown file in your vault folder, so Obsidian or any text editor can open it too.

- **Keys**: press **Space** to see what you can do. Vim keys work in notes (**i** to type, **Esc** to stop). Prefer Ctrl shortcuts? Run \`:set novim\`.
- **Find anything**: **Space Space** searches your notes; **:** runs commands like \`:Today\` or \`:vs Ana Ruiz\`.
- **Diary**: **Space d d** opens today. Press **Ctrl+T** to stamp the time when you start writing.
- **Links**: type \`[[\` and a note's name to link notes together.
- **Jump**: press **s** and a letter, then the red label, to jump anywhere on screen.
- **Hub**: switch to the 3D hub in the top bar and walk to furniture to use the app like a game.

- [ ] Write my first diary entry
`;
