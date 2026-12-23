import { describe, expect, it } from "vitest";
import {
  addHobby,
  readHobbies,
  readItems,
  removeHobby,
  setHobbyDescription,
  setHobbyField,
  taskMeta,
  taskTitle,
  type Item,
} from "./items";
import { makePlan, minutesBetween, planWindow, type Fixed, type Plan } from "./schedule";
import { DEFAULT_PLANNER, normalizePlanner } from "./settings";
import type { Place } from "../places/places";

const HOBBIES = `---
type: hobbies
---
# Hobbies

## Guitar
Fingerstyle, the songs from the book.

- weekly: 3h
- session: 45m-1h30
- priority: high
- skippable: no
- when: evenings
- project: [[Band demo]]

## Climbing
- weekly: 2h
- days: weekends
- place: [[Gym]]
`;

describe("reading what to plan", () => {
  it("reads task signs and keeps the words clean", () => {
    const raw = "- [ ] Write the report 📅 2026-12-20 ⏫ ⏱ 1h30 ⏳ 2026-12-18 #skippable";
    expect(taskMeta(raw)).toEqual({ priority: 4, minutes: 90, on: "2026-12-18", skippable: true });
    expect(taskMeta("- [ ] Call 🔽 ⏱ 45m")).toMatchObject({ priority: 1, minutes: 45 });
    expect(taskMeta("- [ ] Plain")).toMatchObject({ priority: 2, minutes: null, skippable: false });
    expect(taskTitle("Write the report ⏫ ⏱ 1h30 ⏳ 2026-12-18 #skippable")).toBe(
      "Write the report",
    );
  });

  it("reads hobbies, one per heading", () => {
    const [guitar, climbing] = readHobbies(HOBBIES);
    expect(guitar).toMatchObject({
      name: "Guitar",
      description: "Fingerstyle, the songs from the book.",
      weekly: 180,
      session: { min: 45, max: 90 },
      priority: 4,
      skippable: false,
      when: ["evening"],
      project: "Band demo",
    });
    expect(climbing).toMatchObject({ weekly: 120, days: [6, 7], place: "Gym", skippable: true });
  });

  it("finds tasks, hobbies and projects across the vault", () => {
    const notes = [
      { path: "Hobbies.md", content: HOBBIES },
      { path: "Places/Gym.md", content: "---\ntype: place\ntrip: car 15m\n---\n" },
      {
        path: "Projects/Band demo.md",
        content: "---\ntype: project\nweekly: 2h\n---\n- [ ] Record drums\n- [x] Book studio\n",
      },
      {
        path: "Diary/2026-12-16.md",
        content:
          "- [ ] Mix vocals [[Band demo]] 📅 2026-12-19 ⏱ 2h\n- [ ] No date\n- [x] Done 📅 2026-12-17",
      },
    ];
    const items = readItems(notes, 60);
    expect(items.map((i) => `${i.kind}:${i.title}`)).toEqual([
      "hobby:Guitar",
      "hobby:Climbing",
      "task:Mix vocals [[Band demo]]",
      "project:Band demo",
    ]);
    const byTitle = Object.fromEntries(items.map((i) => [i.title, i]));
    expect(byTitle["Climbing"].place).toBe("Places/Gym.md");
    expect(byTitle["Guitar"].project).toBe("Projects/Band demo.md");
    expect(byTitle["Mix vocals [[Band demo]]"]).toMatchObject({
      project: "Projects/Band demo.md",
      minutes: 120,
    });
    expect(byTitle["Band demo"].note).toBe("Next: Record drums; Mix vocals Band demo");
    // Ids depend on the note and the words, not the line, so they survive edits elsewhere.
    expect(readItems(notes, 60)[0].id).toBe(items[0].id);
  });

  it("edits the hobbies note without touching the rest", () => {
    let text = setHobbyField(HOBBIES, "Climbing", "weekly", "3h");
    expect(readHobbies(text)[1].weekly).toBe(180);
    text = setHobbyField(text, "Climbing", "priority", "low");
    expect(readHobbies(text)[1].priority).toBe(1);
    text = setHobbyField(text, "Guitar", "when", "");
    expect(readHobbies(text)[0].when).toEqual([]);
    text = setHobbyDescription(text, "Climbing", "Bouldering with Ana.");
    expect(readHobbies(text)[1]).toMatchObject({
      description: "Bouldering with Ana.",
      weekly: 180,
    });
    text = addHobby(text, "Drawing");
    expect(readHobbies(text).map((h) => h.name)).toEqual(["Guitar", "Climbing", "Drawing"]);
    text = removeHobby(text, "Guitar");
    expect(readHobbies(text).map((h) => h.name)).toEqual(["Climbing", "Drawing"]);
    expect(text.startsWith("---\ntype: hobbies\n---\n# Hobbies")).toBe(true);
  });

  it("keeps planner settings sane", () => {
    expect(normalizePlanner(null)).toEqual(DEFAULT_PLANNER);
    const odd = normalizePlanner({
      dayStart: "25:00",
      dayEnd: "07:00",
      gap: -5,
      trips: [{ name: "Work", mode: "plane" }],
    });
    expect(odd).toMatchObject({ dayStart: "08:00", dayEnd: "23:00", gap: 10 });
    expect(odd.trips[0]).toMatchObject({ name: "Work", mode: "none", back: true });
  });
});

// Wednesday 16 December 2026, 09:00 local time.
const NOW = new Date(2026, 11, 16, 9, 0);
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).toISOString();
const settings = { ...DEFAULT_PLANNER, gap: 10 };

function item(over: Partial<Item>): Item {
  return {
    id: over.title ?? "x",
    kind: "task",
    title: "x",
    path: "Note.md",
    priority: 2,
    skippable: false,
    minutes: 60,
    session: { min: 30, max: 120 },
    when: [],
    days: [],
    ...over,
  };
}

const uni = (day: number, from: number, to: number, title = "Maths class"): Fixed => ({
  id: `uni-${day}-${from}`,
  title,
  start: at(day, from),
  end: at(day, to),
  calendar: "uni@group",
  calendarName: "Uni",
});

function overlaps(plan: Plan) {
  const timed = plan.blocks.map((b) => [Date.parse(b.start), Date.parse(b.end), b.id] as const);
  for (const a of timed)
    for (const b of timed) if (a !== b && a[0] < b[1] && b[0] < a[1]) return [a[2], b[2]];
  return null;
}

describe("planning the week", () => {
  it("covers this week and the next", () => {
    const { from, to } = planWindow(NOW);
    expect(from).toEqual(new Date(2026, 11, 14));
    expect(to).toEqual(new Date(2026, 11, 28));
  });

  it("adds getting ready and the bus around uni, one trip for a day of classes", () => {
    const fixed = [uni(17, 9, 11), uni(17, 11, 13, "Physics lab"), uni(18, 15, 17)];
    const plan = makePlan({ now: NOW, fixed, items: [], places: [], settings });
    const thursday = plan.blocks.filter(
      (b) => b.start.startsWith("2026-12-17") || b.end.startsWith("2026-12-17"),
    );
    expect(thursday.map((b) => [b.title, b.start, b.end])).toEqual([
      ["Get ready for Uni", at(17, 7, 45), at(17, 8, 15)],
      ["Bus to Uni", at(17, 8, 15), at(17, 9)],
      ["Bus home", at(17, 13), at(17, 13, 45)],
    ]);
    expect(plan.blocks.filter((b) => b.kind === "trip")).toHaveLength(4);
  });

  it("uses a place's own way of getting there", () => {
    const church: Place = {
      path: "Places/Cathedral.md",
      name: "Cathedral",
      category: "church",
      address: "Plaça de la Catedral, Girona",
      location: null,
      picture: null,
      trip: { mode: "walk", minutes: 20 },
    };
    const mass: Fixed = {
      id: "m",
      title: "Mass",
      start: at(20, 11),
      end: at(20, 12),
      calendar: "me",
      location: "Cathedral of Girona",
    };
    const plan = makePlan({ now: NOW, fixed: [mass], items: [], places: [church], settings });
    expect(plan.blocks.map((b) => b.title)).toEqual([
      "Get ready for Cathedral",
      "Walk to Cathedral",
      "Walk home",
    ]);
    expect(plan.blocks[1]).toMatchObject({ start: at(20, 10, 40), mode: "walk" });
  });

  it("plans a task before it's due, around the timetable, with a gap", () => {
    const fixed = [uni(16, 10, 18)];
    const task = item({ title: "Report", due: "2026-12-17", minutes: 90 });
    const plan = makePlan({ now: NOW, fixed, items: [task], places: [], settings });
    const blocks = plan.blocks.filter((b) => b.item === "Report");
    expect(blocks).toHaveLength(1);
    // Before the bus at 09:15 there is no room for 90 minutes, so it goes after the bus home.
    expect(blocks[0]).toMatchObject({ start: at(16, 18, 55), end: at(16, 20, 25) });
    expect(overlaps(plan)).toBeNull();
    expect(plan.unplaced).toEqual([]);
  });

  it("spreads a hobby over different days, in its part of the day", () => {
    const guitar = item({
      id: "g",
      kind: "hobby",
      title: "Guitar",
      minutes: 180,
      session: { min: 45, max: 60 },
      when: ["evening"],
      skippable: true,
    });
    const plan = makePlan({ now: NOW, fixed: [], items: [guitar], places: [], settings });
    const thisWeek = plan.blocks.filter((b) => b.item === "g" && b.start < at(21, 0));
    expect(thisWeek).toHaveLength(3);
    expect(new Set(thisWeek.map((b) => b.start.slice(0, 10))).size).toBe(3);
    for (const b of thisWeek) expect(new Date(b.start).getHours()).toBeGreaterThanOrEqual(18);
    // Next week gets its own three hours.
    expect(plan.blocks.filter((b) => b.item === "g" && b.start >= at(21, 0))).toHaveLength(3);
  });

  it("plans the trip to a hobby's place", () => {
    const gym: Place = {
      path: "Places/Gym.md",
      name: "Gym",
      category: "gym",
      address: "",
      location: null,
      picture: null,
      trip: { mode: "car", minutes: 15 },
    };
    const climbing = item({
      id: "c",
      kind: "hobby",
      title: "Climbing",
      minutes: 60,
      session: { min: 60, max: 60 },
      place: gym.path,
      days: [6],
    });
    const plan = makePlan({ now: NOW, fixed: [], items: [climbing], places: [gym], settings });
    const saturday = plan.blocks.filter(
      (b) => b.start.startsWith("2026-12-19") || b.id.startsWith("c~1"),
    );
    expect(saturday.map((b) => b.title)).toEqual(["Car to Gym", "Climbing", "Car home"]);
    expect(minutesBetween(saturday[0].start, saturday[2].end)).toBe(90);
  });

  it("puts what must happen first and leaves out skippable things when the week is full", () => {
    // Busy from 08:00 to 23:00 every day except two free hours on Thursday.
    const fixed: Fixed[] = [];
    for (let day = 16; day < 28; day++) {
      if (day === 17) {
        fixed.push({
          id: `a${day}`,
          title: "Work",
          start: at(day, 8),
          end: at(day, 12),
          calendar: "w",
        });
        fixed.push({
          id: `b${day}`,
          title: "Work",
          start: at(day, 14),
          end: at(day, 23),
          calendar: "w",
        });
      } else
        fixed.push({
          id: `a${day}`,
          title: "Work",
          start: at(day, 8),
          end: at(day, 23),
          calendar: "w",
        });
    }
    const must = item({
      title: "Exam prep",
      priority: 1,
      due: "2026-12-18",
      minutes: 120,
      session: { min: 30, max: 120 },
    });
    const nice = item({
      title: "Tidy up",
      priority: 5,
      due: "2026-12-18",
      minutes: 60,
      skippable: true,
    });
    const plan = makePlan({ now: NOW, fixed, items: [nice, must], places: [], settings });
    const prep = plan.blocks.filter((b) => b.item === "Exam prep");
    expect(prep.reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0)).toBe(120);
    expect(plan.blocks.some((b) => b.item === "Tidy up")).toBe(false);
    expect(plan.unplaced.map((u) => u.title)).toEqual(["Tidy up"]);
  });

  it("squeezes in what must happen, outside the usual day if needed", () => {
    const fixed = [16, 17].map((day) => ({
      id: `w${day}`,
      title: "Work",
      start: at(day, 8),
      end: at(day, 23),
      calendar: "w",
    }));
    const must = item({ title: "Pay rent", due: "2026-12-18", minutes: 30 });
    const plan = makePlan({ now: NOW, fixed, items: [must], places: [], settings });
    const block = plan.blocks.find((b) => b.item === "Pay rent")!;
    expect(block.squeezed).toBe(true);
    expect(new Date(block.start).getHours()).toBe(23);
  });

  it("keeps the week steady when planned again", () => {
    const guitar = item({
      id: "g",
      kind: "hobby",
      title: "Guitar",
      minutes: 120,
      session: { min: 60, max: 60 },
      skippable: true,
    });
    const first = makePlan({ now: NOW, fixed: [], items: [guitar], places: [], settings });
    // A new class lands on one of the blocks: only that block moves.
    const taken = first.blocks.find((b) => b.item === "g")!;
    const clash: Fixed = {
      id: "new",
      title: "Seminar",
      start: taken.start,
      end: taken.end,
      calendar: "x",
    };
    const later = new Date(NOW.getTime() + 60_000);
    const second = makePlan({
      now: later,
      fixed: [clash],
      items: [guitar],
      places: [],
      settings,
      previous: first,
    });
    const before = first.blocks.filter((b) => b.item === "g" && b.id !== taken.id);
    for (const b of before) expect(second.blocks.find((n) => n.id === b.id)?.start).toBe(b.start);
    expect(second.blocks.find((b) => b.id === taken.id)?.start).not.toBe(taken.start);
    expect(overlaps(second)).toBeNull();
  });

  it("counts what already happened this week", () => {
    const guitar = item({
      id: "g",
      kind: "hobby",
      title: "Guitar",
      minutes: 120,
      session: { min: 60, max: 60 },
      skippable: true,
    });
    const previous: Plan = {
      version: 1,
      made: at(14, 8),
      from: at(14, 0),
      to: at(28, 0),
      blocks: [
        {
          id: "g~1",
          kind: "hobby",
          title: "Guitar",
          start: at(15, 19),
          end: at(15, 20),
          item: "g",
        },
      ],
      unplaced: [],
    };
    const plan = makePlan({ now: NOW, fixed: [], items: [guitar], places: [], settings, previous });
    const thisWeek = plan.blocks.filter((b) => b.item === "g" && b.start < at(21, 0));
    expect(thisWeek.map((b) => b.id).sort()).toEqual(["g~1", "g~2"]);
  });

  it("plans around what you put somewhere yourself, and only there", () => {
    const items = [
      item({ id: "report", title: "Report", due: "2026-12-18", minutes: 120 }),
      item({ id: "guitar", title: "Guitar", kind: "hobby", minutes: 120 }),
    ];
    const pins = [{ item: "guitar", start: at(16, 10), end: at(16, 11, 30) }];
    const plan = makePlan({
      now: NOW,
      fixed: [],
      items,
      places: [],
      settings,
      choices: { pins, skips: [] },
    });
    const guitar = plan.blocks.filter((b) => b.item === "guitar" && b.start < at(21, 0));
    expect(guitar[0]).toMatchObject({ start: at(16, 10), end: at(16, 11, 30), pinned: true });
    // The week's other half hour is planned as usual, and nothing lands on the pin.
    expect(guitar.reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0)).toBe(120);
    expect(overlaps(plan)).toBeNull();

    // Moved to the evening: the old place is free again.
    const moved = makePlan({
      now: NOW,
      fixed: [],
      items,
      places: [],
      settings,
      previous: plan,
      choices: { pins: [{ item: "guitar", start: at(16, 20), end: at(16, 22) }], skips: [] },
    });
    const now = moved.blocks.filter((b) => b.pinned);
    expect(now.map((b) => b.start)).toEqual([at(16, 20)]);
    expect(overlaps(moved)).toBeNull();
  });

  it("leaves a hobby out of one week without calling it a miss", () => {
    const items = [item({ id: "guitar", title: "Guitar", kind: "hobby", minutes: 120 })];
    const input = { now: NOW, fixed: [], items, places: [], settings };
    const plan = makePlan({
      ...input,
      previous: makePlan(input),
      choices: { pins: [], skips: [{ item: "guitar", week: "2026-12-14" }] },
    });
    expect(plan.blocks.every((b) => b.start >= new Date(2026, 11, 21).toISOString())).toBe(true);
    expect(plan.blocks.length).toBeGreaterThan(0);
    expect(plan.unplaced).toEqual([]);
  });

  it("doesn't plan a deleted block somewhere else", () => {
    const items = [item({ id: "guitar", title: "Guitar", kind: "hobby", minutes: 120 })];
    const input = { now: NOW, fixed: [], items, places: [], settings };
    const before = makePlan(input);
    const [gone] = before.blocks;
    const cut = { item: "guitar", start: gone.start, end: gone.end };
    const after = makePlan({
      ...input,
      previous: { ...before, blocks: before.blocks.filter((b) => b !== gone) },
      choices: { pins: [], skips: [], cuts: [cut] },
    });
    const total = (blocks: typeof before.blocks) =>
      blocks.reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0);
    expect(total(before.blocks) - total(after.blocks)).toBe(minutesBetween(gone.start, gone.end));
    expect(after.unplaced).toEqual([]);
  });
});
