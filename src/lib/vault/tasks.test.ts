import { appendTask, findTasks, groupTasks, toggleTaskLine } from "./tasks";

describe("tasks", () => {
  const content = "# List\n- [ ] Milk\n- [x] Bread\ntext";

  it("finds open and done checkboxes with their line", () => {
    expect(findTasks({ path: "a.md", content })).toEqual([
      { path: "a.md", line: 1, text: "Milk", done: false, mark: " " },
      { path: "a.md", line: 2, text: "Bread", done: true, mark: "x" },
    ]);
  });

  it("toggles one line only", () => {
    expect(toggleTaskLine(content, 1)).toBe("# List\n- [x] Milk\n- [x] Bread\ntext");
    expect(toggleTaskLine(content, 2)).toContain("- [ ] Bread");
  });

  it("appends a task on a new line", () => {
    expect(appendTask("a", "Call mum")).toBe("a\n- [ ] Call mum\n");
  });
});

describe("task groups", () => {
  const now = new Date(2026, 11, 4);
  const notes = [
    {
      path: "Diary/2026/12 December/2026-12-04.md",
      content: "- [ ] From today's diary\n- [x] Done one",
    },
    {
      path: "Projects/A.md",
      content:
        "- [ ] Late 📅 2026-12-01\n- [ ] Due today 📅 2026-12-04\n- [ ] Soon 📅 2026-12-09\n- [ ] Whenever",
    },
  ];

  it("reads due dates and strips them from the text", () => {
    expect(findTasks(notes[1])[0]).toMatchObject({ text: "Late", due: "2026-12-01" });
  });
  it("sorts tasks into overdue, today, upcoming, someday and done", () => {
    const g = groupTasks(notes.flatMap(findTasks), now);
    const texts = (list: { text: string }[]) => list.map((t) => t.text);
    expect(texts(g.overdue)).toEqual(["Late"]);
    expect(texts(g.today)).toEqual(["From today's diary", "Due today"]);
    expect(texts(g.upcoming)).toEqual(["Soon"]);
    expect(texts(g.other)).toEqual(["Whenever"]);
    expect(texts(g.done)).toEqual(["Done one"]);
  });
});
