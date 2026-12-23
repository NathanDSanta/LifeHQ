import { taskMeta } from "../planner/items";
import { appendTask, findTasks } from "../vault/tasks";
import { findDate } from "./dates";
import { parseQuick, taskText } from "./quickAdd";

const now = new Date(2026, 11, 16, 10); // a Wednesday
const date = (text: string) => findDate(text, now)?.date ?? null;

describe("dates", () => {
  it("reads the ways people say a day", () => {
    expect(date("tomorrow")).toBe("2026-12-17");
    expect(date("friday")).toBe("2026-12-18");
    expect(date("wednesday")).toBe("2026-12-23");
    expect(date("by fri")).toBe("2026-12-18");
    expect(date("in 3 days")).toBe("2026-12-19");
    expect(date("24 dec")).toBe("2026-12-24");
    expect(date("January 5th")).toBe("2027-01-05");
    expect(date("2026-12-31")).toBe("2026-12-31");
  });
  it("leaves words alone", () => {
    for (const text of ["sun cream", "march on", "31 feb", "the sat nav", "fridays"])
      expect(date(text)).toBeNull();
  });
});

describe("quick add", () => {
  it("reads a whole task", () => {
    const task = parseQuick("Finish the lab report friday 2h high", now);
    expect(task).toMatchObject({
      title: "Finish the lab report",
      due: "2026-12-18",
      minutes: 120,
      priority: "high",
    });
    expect(taskText(task)).toBe("Finish the lab report 📅 2026-12-18 ⏫ ⏱ 2h");
  });
  it("writes what the planner reads back", () => {
    const line = appendTask(
      "",
      taskText(parseQuick("Read 1h30 tomorrow skippable low @Thesis", now)),
    );
    expect(findTasks({ path: "a.md", content: line })[0].due).toBe("2026-12-17");
    expect(taskMeta(line)).toMatchObject({ priority: 1, minutes: 90, skippable: true });
  });
  it("keeps words that only look like signs", () => {
    expect(parseQuick("High school essay", now)).toMatchObject({ title: "High school essay" });
    expect(parseQuick("High school essay", now).priority).toBeUndefined();
    expect(parseQuick("Watch Friday", now, ["due"]).title).toBe("Watch Friday");
  });
});
