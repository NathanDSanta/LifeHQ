import { itemsByDay } from "./days";
import type { Block, Fixed } from "./schedule";

const event = (id: string, start: string, end: string, allDay = false): Fixed => ({
  id,
  title: id,
  start,
  end,
  allDay,
  calendar: "c",
});
const at = (day: number, hour: number) => new Date(2027, 0, day, hour).toISOString();
const from = new Date(2027, 0, 1);
const to = new Date(2027, 1, 1);

describe("the calendar's days", () => {
  it("puts events on every day they last, all-day ones on their own day only", () => {
    const events = [
      event("holiday", "2027-01-06", "2027-01-07", true),
      event("trip", "2026-12-30", "2027-01-03", true),
      event("party", at(9, 22), at(10, 2)),
      event("before", "2026-12-20", "2027-01-01", true),
      event("after", "2027-02-01", "2027-02-02", true),
      event("reminder", at(12, 9), at(12, 9)),
    ];
    const days = itemsByDay({ events, blocks: [], notes: [] }, from, to);
    const flat = [...days].map(([d, list]) => [d.slice(5), list.map((i) => i.time + i.title)]);
    expect(flat).toEqual([
      ["01-06", ["holiday"]],
      ["01-01", ["trip"]],
      ["01-02", ["trip"]],
      ["01-09", ["22:00party"]],
      ["01-10", ["party"]],
      ["01-12", ["09:00reminder"]],
    ]);
  });

  it("shows dated tasks once: where the plan has them, or on their day", () => {
    const content =
      "- [ ] Essay 📅 2027-01-15\n- [ ] Exam 📅 2027-01-20\n- [x] Old 📅 2027-01-02\n";
    const block = {
      id: "b",
      kind: "task",
      title: "Essay",
      start: at(12, 10),
      end: at(12, 11),
      path: "Uni.md",
      line: 0,
    } as Block;
    const days = itemsByDay(
      { events: [], blocks: [block], notes: [{ path: "Uni.md", content }] },
      from,
      to,
    );
    expect([...days.keys()].sort()).toEqual(["2027-01-02", "2027-01-12", "2027-01-20"]);
    expect(days.get("2027-01-02")![0].done).toBe(true);
    expect(days.get("2027-01-12")![0].time).toBe("10:00");
  });
});
