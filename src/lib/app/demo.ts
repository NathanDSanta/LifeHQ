import { dailyPath, dailyTemplate, isoDate } from "../vault/daily";

/** Notes written into a brand new vault, so the first launch is not empty. */
export function welcomeNotes(today: Date): Record<string, string> {
  const inDays = (n: number) =>
    isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
  return {
    "Hobbies.md": HOBBIES,
    "Uni/Cybersecurity.md": `# Cybersecurity\n\n- [ ] Research project proposal 📅 ${inDays(4)} ⏫ ⏱ 3h\n- [ ] Read the TLS chapter 📅 ${inDays(2)} ⏱ 1h\n`,
    "Welcome.md": WELCOME,
    "People/Ana Ruiz.md":
      "---\ntype: person\nname: Ana Ruiz\nbirthday: 1999-05-14\ninstagram: @ana.ruiz\nphone:\nrelationship: 7\n---\n## How we met\nWe shared a desk at uni and never stopped talking.\n",
    "Projects/LifeHQ.md":
      "---\ntype: project\nkey: LIF\nrepo: NathanDSanta/LifeHQ\nweekly: 3h\npriority: medium\n---\n# LifeHQ\n\nTasks get ids (LIF-4): name one in a commit, a branch or a pull request and it moves on the board.\n\n- [x] Install LifeHQ LIF-1\n- [ ] Pop-out dashboards LIF-2\n- [/] Weekly review template LIF-3\n- [ ] Places and a map LIF-4\n- [ ] Timetable LIF-5\n- [ ] Hobbies page LIF-6\n- [ ] Reading list LIF-7\n- [ ] Sync status in the tray LIF-9\n",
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
      `## 09:14\nCoffee with [[Ana Ruiz|Ana]] at [Café Le Bistrot](geo:41.98606,2.82491). She suggested a trip to Lisbon.\n\n- [ ] Book train tickets 📅 ${inDays(3)} ⏱ 30m #skippable\n`,
  };
}

/** A place note for the demo vault, around Girona's old town. */
function place(category: string, address: string, location: string, trip: string, text: string) {
  const fields = [`category: ${category}`, `address: ${address}`, `location: ${location}`];
  return `---\ntype: place\n${fields.join("\n")}\npicture:\ntrip: ${trip}\n---\n${text}\n`;
}

const HOBBIES = `---
type: hobbies
---
# Hobbies

One heading per hobby. The planner finds time for each one every week.

## Guitar
Fingerstyle: the songs from the book, then my own.

- weekly: 3h
- session: 45m-1h30
- priority: high
- skippable: no
- when: evenings

## Climbing
Bouldering with Ana.

- weekly: 2h
- session: 1h-2h
- days: weekends
- place: [[Montilivi sports centre]]
- skippable: yes

## Drawing
- weekly: 1h30
- session: 30m-45m
- priority: low
- skippable: yes
`;

const WELCOME = `# Welcome to LifeHQ

Everything you write is a plain Markdown file in your vault folder, so Obsidian or any text editor can open it too.

- **Keys**: press **Space** to see what you can do. Vim keys work in notes (**i** to type, **Esc** to stop). Prefer Ctrl shortcuts? Run \`:set novim\`.
- **Find anything**: **Space Space** searches your notes; **:** runs commands like \`:Today\` or \`:vs Ana Ruiz\`.
- **Diary**: **Space d d** opens today. Press **Ctrl+T** to stamp the time when you start writing.
- **Links**: type \`[[\` and a note's name to link notes together.
- **Places**: \`:Place Name\` makes a note for a place; the **map** in the top bar shows them all.
- **Jump**: press **s** and a letter, then the red label, to jump anywhere on screen.
- **Timetable**: the planner fits your tasks, hobbies and projects around your week (**Space a p**).
- **GitHub**: a project can follow a repository, and its tasks move as you commit (Settings → GitHub).

- [ ] Write my first diary entry
`;
