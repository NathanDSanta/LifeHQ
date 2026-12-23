import { noteKind, notePictures } from "./kind";
import { noteSummary } from "./summary";

const around = { notes: [], plan: null, fixed: [] };

describe("the grey line under a title", () => {
  it("says what matters for each kind of note", () => {
    const ana = '---\ntype: person\nname: Ana\ninstagram: "@ana"\nrelationship: 7\n---\n';
    expect(noteSummary("People/Ana.md", ana, around)).toEqual(["@ana", "Closeness 7 of 10"]);
    const app = "---\ntype: project\nstatus: paused\nweekly: 3h\n---\n- [ ] One\n- [x] Two\n";
    const notes = [{ path: "App.md", content: app }];
    expect(noteSummary("App.md", app, { ...around, notes })).toEqual([
      "Paused",
      "1 open task",
      "3h a week",
    ]);
  });
  it("stays empty when there is nothing to say", () => {
    expect(noteSummary("A.md", "Just words", around)).toEqual([]);
    expect(noteSummary("A.md", "---\ntype: idea\nbanner: x.png\n---\n", around)).toEqual([]);
  });
  it("sums up a day from the plan and the tasks due", () => {
    const at = (time: string) => new Date(`2026-12-17T${time}`).toISOString();
    const block = (kind: "trip" | "task", start: string, end: string) => ({
      id: start,
      kind,
      title: "",
      start: at(start),
      end: at(end),
      ...(kind === "task" && { item: "t" }),
    });
    const day = {
      notes: [{ path: "T.md", content: "- [ ] Book 📅 2026-12-17\n- [x] Done 📅 2026-12-17" }],
      fixed: [{ id: "f", title: "Class", start: at("10:00"), end: at("12:00"), calendar: "c" }],
      plan: {
        version: 1 as const,
        made: "",
        from: "",
        to: "",
        unplaced: [],
        blocks: [
          block("trip", "09:15", "10:00"),
          block("trip", "12:00", "12:45"),
          block("task", "15:00", "16:30"),
        ],
      },
    };
    expect(noteSummary("Diary/2026/12 December/2026-12-17.md", "", day)).toEqual([
      "1 event",
      "home by 12:45",
      "1h 30m planned",
      "1 task due",
    ]);
  });
});

describe("kinds", () => {
  it("come from the diary folder or the type field", () => {
    expect(noteKind("Diary/2026/12 December/2026-12-17.md", "")).toBe("day");
    expect(noteKind("A.md", '---\ntype: "Place"\n---\n')).toBe("place");
    expect(noteKind("A.md", "text")).toBe("note");
    expect(notePictures("A.md", "text")).toBeNull();
  });
});
