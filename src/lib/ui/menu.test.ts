import { describe, expect, it } from "vitest";
import { tidy } from "./menu.svelte";
import { movePaths } from "../sidebar/icons.svelte";
import { foldersOf } from "../cmdline/completions";

const item = (label: string) => ({ label, run: () => {} });

describe("menus", () => {
  it("drops stray dividers", () => {
    const out = tidy(["-", item("a"), "-", "-", item("b"), "-"]);
    expect(out.map((e) => (e === "-" ? e : e.label))).toEqual(["a", "-", "b"]);
  });
});

describe("icon choices", () => {
  it("follow a renamed folder and go with a deleted one", () => {
    const chosen = { "Work/a.md": "star", Work: "briefcase", "Workshop.md": "hammer" };
    expect(movePaths(chosen, "Work", "Jobs")).toEqual({
      "Jobs/a.md": "star",
      Jobs: "briefcase",
      "Workshop.md": "hammer",
    });
    expect(movePaths(chosen, "Work", null)).toEqual({ "Workshop.md": "hammer" });
  });
});

describe("folder completion", () => {
  it("lists every folder that holds a note", () => {
    const notes = [
      { path: "A/B/c.md", title: "c", content: "" },
      { path: "d.md", title: "d", content: "" },
    ];
    expect(foldersOf(notes)).toEqual(["A", "A/B"]);
  });
});
