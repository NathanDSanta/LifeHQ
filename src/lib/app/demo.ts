import { setField } from "../notes/fields";
import { dailyPath, dailyTemplate, isoDate } from "../vault/daily";

/** Made-up notes for the browser preview. The desktop app starts with whatever is in its folder. */
export function welcomeNotes(today: Date): Record<string, string> {
  const inDays = (n: number) =>
    isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
  return {
    "Hobbies.md": HOBBIES,
    "Uni/Cybersecurity.md": `Notes for the [[Networks]] half of the course are in their own note.\n\n- [ ] Research project proposal 📅 ${inDays(4)} ⏫ ⏱ 3h\n- [ ] Read the TLS chapter 📅 ${inDays(2)} ⏱ 1h\n`,
    "Welcome.md": WELCOME,
    "People/Ana Ruiz.md":
      "---\ntype: person\nname: Ana Ruiz\nbirthday: 1999-05-14\ninstagram: @ana.ruiz\nphone:\nrelationship: 7\n---\n## How we met\nWe shared a desk at uni and never stopped talking.\n",
    "Projects/Tidepool/Tidepool.md":
      "---\ntype: project\nkey: TID\nrepo: demo/tidepool\nweekly: 3h\npriority: medium\n---\nAn app that says when the water is right. [[Ana Ruiz|Ana]] draws the screens.\n",
    "Projects/Tidepool/Tidepool board.md":
      "---\ntype: board\n---\n- [x] Read the tide tables TID-1\n- [ ] Tide chart for the week TID-2\n- [/] Saved spots TID-3\n- [ ] Map of swimming spots TID-4\n- [ ] Alert before low tide TID-5\n- [ ] Quiet hours for alerts TID-6\n- [ ] Water temperature TID-7\n",
    "Projects/Tidepool/Harbours to add.md":
      "Roses, Blanes and Sant Feliu publish their tables too.\n",
    "Projects/Kitchen shelves.md":
      "---\ntype: project\nstatus: active\n---\n- [x] Measure the wall\n- [ ] Buy the brackets\n- [ ] Borrow a drill\n",
    "Uni/Networks.md":
      "# Networks\n\nThe handshake finally clicked: the certificate only proves **who** you are talking to. The keys come from somewhere else.\n\nSee also [[Cybersecurity]].\n",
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
    ".lifehq/time.json": JSON.stringify(
      [0, 1, 3, 4, 7, 8, 10, 14, 15, 18, 21, 24].map((days, i) => {
        const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days, 0, 5);
        const minutes = [50, 25, 90, 40][i % 4];
        const end = new Date(start.getTime() + minutes * 60_000);
        const project = "Projects/Tidepool/Tidepool.md";
        return { title: "Tidepool", project, start, end, minutes };
      }),
    ),
    ...Object.fromEntries(
      [["calm"], ["tired", "proud"], ["calm", "grateful"]].map((felt, i) => {
        const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i - 1);
        return [dailyPath(day), `${setField(dailyTemplate(day), "feeling", felt)}A quiet one.\n`];
      }),
    ),
    [dailyPath(today)]:
      dailyTemplate(today) +
      `## 09:14\nCoffee with [[Ana Ruiz|Ana]] at [Café Le Bistrot](geo:41.98606,2.82491) before class. She thinks Lisbon in March is cheaper than waiting for summer.\n\n- [ ] Book the train tickets 📅 ${inDays(3)} ⏱ 30m #skippable\n\n## 17:40\nWalked home the long way, past the [[Cathedral]].\n`,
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

const WELCOME = `This is a preview, with made-up notes that are gone when you close it.

Everything you write is a plain Markdown file in a folder of yours, so any text editor can open it too.

- **Ctrl+K** finds a note, a day or anything the app can do
- **Ctrl+Shift+N** adds a task from one line: try \`call the dentist friday 15m\`
- Type \`[[\` to link a note, and rest the pointer on a link to peek at it
- **Right-click** anything to see what you can do with it
- **Ctrl+J**, a letter or two and then the label jumps anywhere on screen

- [ ] Write something in today's diary
`;
