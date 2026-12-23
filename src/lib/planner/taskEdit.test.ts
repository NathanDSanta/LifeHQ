import { findTasks } from "../vault/tasks";
import { taskMeta } from "./items";
import { editTaskLine } from "./taskEdit";

describe("changing a task's signs", () => {
  const line = "  - [ ] Read [[TLS]] 📅 2026-12-18 ⏫ ⏱ 1h 30m UNI-4";

  it("changes one sign and leaves the rest", () => {
    const later = editTaskLine(line, { due: "2026-12-20" });
    expect(findTasks({ path: "a.md", content: later })[0].due).toBe("2026-12-20");
    expect(taskMeta(later)).toEqual(taskMeta(line));
    expect(later).toContain("UNI-4");
    expect(taskMeta(editTaskLine(line, { minutes: 45, priority: "low" }))).toMatchObject({
      minutes: 45,
      priority: 1,
    });
  });
  it("takes signs away", () => {
    const bare = editTaskLine(line, { due: null, minutes: null, priority: "normal" });
    expect(bare).toBe("  - [ ] Read [[TLS]] UNI-4");
    expect(editTaskLine(editTaskLine(bare, { skippable: true }), { skippable: false })).toBe(bare);
  });
});
