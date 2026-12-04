import { COMMANDS_FOR_TEST } from "./fixtures";
import { completions } from "./completions";
import { normalKey } from "./cmdlineVim";
import { findSpec, parseEx } from "./ex";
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

describe(":commands", () => {
  it("parses names, bangs and arguments", () => {
    expect(parseEx(":vs People/Ana")).toEqual({ name: "vs", bang: false, args: "People/Ana" });
    expect(parseEx("Banner!")).toEqual({ name: "Banner", bang: true, args: "" });
  });
  it("accepts Vim abbreviations", () => {
    expect(findSpec(COMMANDS_FOR_TEST, "vs")?.name).toBe("vsplit");
    expect(findSpec(COMMANDS_FOR_TEST, "vspl")?.name).toBe("vsplit");
    expect(findSpec(COMMANDS_FOR_TEST, "v")).toBeUndefined();
    expect(findSpec(COMMANDS_FOR_TEST, "w")?.name).toBe("write");
  });
  it("completes commands, then notes and options", () => {
    const sources = {
      commands: COMMANDS_FOR_TEST,
      notes,
      actions: [{ id: "tab.close", desc: "Close" }],
    };
    expect(completions("ex", "vs", sources).map((i) => i.label)).toEqual(["vsplit"]);
    expect(completions("ex", "vs ana", sources)[0].fill).toBe("vs People/Ana Ruiz");
    expect(completions("ex", "set nov", sources).map((i) => i.label)).toEqual(["novim"]);
    expect(completions("ex", "map <leader>x tab", sources)[0].fill).toBe("map <leader>x tab.close");
    expect(completions("search", "life", sources)[0].path).toBe("Projects/LifeHQ.md");
  });
});

describe("cmdline normal mode", () => {
  const line = { text: "edit Ana Ruiz", cursor: 0 };
  it("moves by words and to the ends", () => {
    expect(normalKey(line, "w")?.cursor).toBe(5);
    expect(normalKey({ ...line, cursor: 9 }, "b")?.cursor).toBe(5);
    expect(normalKey(line, "$")?.cursor).toBe(12);
  });
  it("edits and goes back to insert", () => {
    expect(normalKey({ ...line, cursor: 4 }, "D")?.text).toBe("edit");
    expect(normalKey(line, "A")).toEqual({ text: line.text, cursor: 13, insert: true });
    expect(normalKey(line, "z")).toBeNull();
  });
});
