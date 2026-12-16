import { isoDate } from "../vault/daily";
import { eventsByDay, shiftAnchor, viewDays } from "./calendar";

const friday = new Date(2026, 11, 4);

describe("calendar", () => {
  it("shows weeks from Monday, work weeks without the weekend", () => {
    expect(viewDays("week", friday).map(isoDate)).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(viewDays("workweek", friday).map((d) => d.getDay())).toEqual([1, 2, 3, 4, 5]);
    expect(viewDays("day", friday).map(isoDate)).toEqual(["2026-12-04"]);
  });
  it("always shows six weeks for a month", () => {
    const days = viewDays("month", friday);
    expect(days).toHaveLength(42);
    expect(isoDate(days[0])).toBe("2026-11-30");
  });
  it("pages by a day, a week or a month", () => {
    expect(isoDate(shiftAnchor("day", friday, 1))).toBe("2026-12-05");
    expect(isoDate(shiftAnchor("week", friday, -1))).toBe("2026-11-27");
    expect(isoDate(shiftAnchor("month", friday, 1))).toBe("2027-01-01");
  });
  it("turns diary stamps into timed events and due tasks into all-day items", () => {
    const notes = [
      {
        path: "Diary/2026/12 December/2026-12-04.md",
        content: "## 09:14\nCoffee with [[Ana Ruiz|Ana]]\n",
      },
      {
        path: "Projects/Trip.md",
        content: "- [ ] Book train 📅 2026-12-04\n- [ ] Later 📅 2027-01-01",
      },
    ];
    const events = eventsByDay(notes, [friday]).get("2026-12-04");
    expect(events).toEqual([
      { time: "09:14", text: "Coffee with Ana", path: notes[0].path },
      { time: null, text: "Book train", path: notes[1].path, done: false },
    ]);
  });
});
