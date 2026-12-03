import { appendTask, findTasks, toggleTaskLine } from "./tasks";

describe("tasks", () => {
  const content = "# List\n- [ ] Milk\n- [x] Bread\ntext";

  it("finds open and done checkboxes with their line", () => {
    expect(findTasks({ path: "a.md", content })).toEqual([
      { path: "a.md", line: 1, text: "Milk", done: false },
      { path: "a.md", line: 2, text: "Bread", done: true },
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
