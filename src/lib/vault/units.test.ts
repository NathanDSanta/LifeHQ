import { insertStamp } from "./daily";
import { parseNote, writeNote } from "./frontmatter";
import { findLinks, plainLinks } from "./links";
import { hasOwnText, indexList, withIndexList } from "./folderIndex";

describe("insertStamp", () => {
  const at = new Date(2026, 11, 3, 21, 40);
  it("puts a heading on its own paragraph and the cursor under it", () => {
    const r = insertStamp("Morning text", 12, at);
    expect(r.text).toBe("Morning text\n\n## 21:40\n");
    expect(r.cursor).toBe(r.text.length);
  });
  it("works on an empty note", () => {
    expect(insertStamp("", 0, at).text).toBe("## 21:40\n");
  });
});

describe("frontmatter", () => {
  it("round-trips simple fields", () => {
    const text = "---\ntype: daily\ndate: 2026-12-03\n---\n# Hi\n";
    const note = parseNote(text);
    expect(note.fields.type).toBe("daily");
    expect(writeNote(note)).toBe(text);
  });
  it("leaves notes without frontmatter alone", () => {
    expect(parseNote("# Hi").body).toBe("# Hi");
  });
});

describe("findLinks", () => {
  it("reads targets, labels and embeds", () => {
    const links = findLinks("See [[Ana Ruiz|Ana]] and ![[2026-12-02#^e0914]]");
    expect(links).toEqual([
      { target: "Ana Ruiz", label: "Ana", embed: false },
      { target: "2026-12-02", label: "2026-12-02", embed: true },
    ]);
  });
});

describe("plainLinks", () => {
  it("keeps the words of note links and web or place links", () => {
    expect(plainLinks("Coffee with [[Ana Ruiz|Ana]] at [Café](geo:41.98,2.82)")).toBe(
      "Coffee with Ana at Café",
    );
    expect(plainLinks("![pic](a.png) and [site](https://x.org)")).toBe("![pic](a.png) and site");
  });
});

describe("index list", () => {
  it("replaces only the generated block", () => {
    const list = indexList([{ path: "A.md", name: "A.md", isDir: false }], new Set());
    const content = withIndexList(`# Top\nintro\n\n${list}\n`, indexList([], new Set()));
    expect(content).toContain("intro");
    expect(content).not.toContain("[[A]]");
    expect(hasOwnText(content)).toBe(true);
  });
});
