import { firstParagraph, isSubsequence, searchNotes } from "./search";

const notes = [
  {
    path: "People/Ana Ruiz.md",
    title: "Ana Ruiz",
    content: "---\ntype: person\n---\n# Ana\n\nMet at **uni**.\nLoves [[Lisbon|trains]].\n\nMore.",
  },
  { path: "Projects/LifeHQ.md", title: "LifeHQ", content: "# LifeHQ\n- [ ] Add a pet" },
  { path: "Welcome.md", title: "Welcome", content: "Hello Ana" },
];

describe("quicksearch", () => {
  it("ranks title matches above text matches", () => {
    expect(searchNotes(notes, "ana").map((r) => r.title)).toEqual(["Ana Ruiz", "Welcome"]);
    expect(searchNotes(notes, "lhq")[0].title).toBe("LifeHQ");
  });
  it("shows the folder and the first paragraph", () => {
    const [ana] = searchNotes(notes, "ana");
    expect(ana.folder).toBe("People");
    expect(ana.preview).toBe("Met at uni. Loves trains.");
    expect(firstParagraph("# T\n- [ ] Add a pet")).toBe("Add a pet");
  });
  it("matches letters in order", () => {
    expect(isSubsequence("lhq", "lifehq")).toBe(true);
    expect(isSubsequence("qhl", "lifehq")).toBe(false);
  });
});
