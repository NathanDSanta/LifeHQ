import { selection, topmost } from "./selection.svelte";

const shown = ["A", "A/one.md", "A/two.md", "B.md", "C.md"];

it("picks everything between two clicks, both ways", () => {
  selection.start("B.md");
  selection.extend("A/one.md", shown, null);
  expect(selection.paths).toEqual(["A/one.md", "A/two.md", "B.md"]);
  selection.extend("C.md", shown, null);
  expect(selection.paths).toEqual(["B.md", "C.md"]);
  selection.start("C.md");
  expect(selection.paths).toEqual([]);
});

it("starts from the open note, or from the row itself", () => {
  selection.start("gone.md");
  selection.extend("B.md", shown, null);
  expect(selection.paths).toEqual(["B.md"]);
});

it("leaves out what a picked folder already holds", () => {
  expect(topmost(["A", "A/one.md", "AB.md"])).toEqual(["A", "AB.md"]);
});
