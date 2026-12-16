import { dailyPath, dailyTemplate } from "../vault/daily";

/** Notes written into a brand new vault, so the first launch is not empty. */
export function welcomeNotes(today: Date): Record<string, string> {
  return {
    "Welcome.md": WELCOME,
    "People/Ana Ruiz.md":
      "---\ntype: person\nname: Ana Ruiz\nbirthday: 1999-05-14\ninstagram: @ana.ruiz\nphone:\nrelationship: 7\n---\n## How we met\nWe shared a desk at uni and never stopped talking.\n",
    "Projects/LifeHQ.md":
      "---\ntype: project\n---\n# LifeHQ\n\n- [ ] Decorate my room\n- [ ] Add a pet\n- [x] Install LifeHQ\n",
    "Places/Home.md": place(
      "home",
      "Plaça de la Independència, Girona",
      "41.98455, 2.82627",
      "",
      "Where the day starts.",
    ),
    "Places/Uni.md": place(
      "uni",
      "Plaça de Sant Domènec 3, Girona",
      "41.98667, 2.82596",
      "bus 45m",
      "Lectures are on the second floor; the library stays open until 21:00.",
    ),
    "Places/Cathedral.md": place(
      "church",
      "Plaça de la Catedral, Girona",
      "41.98738, 2.82646",
      "car 15m",
      "Mass on Sundays at 11:00.",
    ),
    "Places/Montilivi sports centre.md": place(
      "gym",
      "Carrer del Comte de Bell-lloc, Girona",
      "41.96921, 2.81645",
      "bike 15m",
      "Climbing wall on the first floor.",
    ),
    "Places/El Celler.md": place(
      "restaurant",
      "Carrer de Can Sunyer 48, Girona",
      "41.97391, 2.80885",
      "car 10m",
      "Booking a table weeks ahead is a must.",
    ),
    [dailyPath(today)]:
      dailyTemplate(today) +
      "## 09:14\nCoffee with [[Ana Ruiz|Ana]] at [Café Le Bistrot](geo:41.98606,2.82491). She suggested a trip to Lisbon.\n\n- [ ] Book train tickets\n",
  };
}

/** A place note for the demo vault, around Girona's old town. */
function place(category: string, address: string, location: string, trip: string, text: string) {
  const fields = [`category: ${category}`, `address: ${address}`, `location: ${location}`];
  return `---\ntype: place\n${fields.join("\n")}\npicture:\ntrip: ${trip}\n---\n${text}\n`;
}

const WELCOME = `# Welcome to LifeHQ

Everything you write is a plain Markdown file in your vault folder, so Obsidian or any text editor can open it too.

- **Keys**: press **Space** to see what you can do. Vim keys work in notes (**i** to type, **Esc** to stop). Prefer Ctrl shortcuts? Run \`:set novim\`.
- **Find anything**: **Space Space** searches your notes; **:** runs commands like \`:Today\` or \`:vs Ana Ruiz\`.
- **Diary**: **Space d d** opens today. Press **Ctrl+T** to stamp the time when you start writing.
- **Links**: type \`[[\` and a note's name to link notes together.
- **Places**: \`:Place Name\` makes a note for a place; the **map** in the top bar shows them all.
- **Jump**: press **s** and a letter, then the red label, to jump anywhere on screen.
- **Hub**: switch to the 3D hub in the top bar and walk to furniture to use the app like a game.

- [ ] Write my first diary entry
`;
