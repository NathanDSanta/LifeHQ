import { describe, expect, it } from "vitest";
import { tidy } from "./menu.svelte";
import { movePaths } from "../sidebar/icons.svelte";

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
