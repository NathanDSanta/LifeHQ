// @vitest-environment jsdom
import { parseDiff, parsePatch } from "./diff";
import { address, safeHtml } from "./html";
import { ago } from "./web";

const text = (html: string) => {
  const box = document.createElement("div");
  box.append(safeHtml(html, { repo: "me/app", branch: "main" }));
  return box.innerHTML;
};

describe("diffs", () => {
  it("numbers lines on both sides", () => {
    const lines = parsePatch("@@ -3,2 +3,3 @@ fn\n same\n-old\n+new\n+more\n");
    expect(lines.map((l) => [l.kind, l.old, l.new])).toEqual([
      ["hunk", undefined, undefined],
      ["same", 3, 3],
      ["del", 4, undefined],
      ["add", undefined, 4],
      ["add", undefined, 5],
    ]);
  });
  it("reads several files, a rename and a binary one", () => {
    const files = parseDiff(
      [
        "diff --git a/a.ts b/a.ts\nindex 1..2 100644\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n--- x\n+++ y",
        "diff --git a/old name.ts b/new name.ts\nsimilarity index 100%\nrename from old name.ts\nrename to new name.ts",
        "diff --git a/p.png b/p.png\nBinary files a/p.png and b/p.png differ\n",
      ].join("\n"),
    );
    expect(files.map((f) => [f.name, f.added, f.removed, f.note])).toEqual([
      ["a.ts", 1, 1, undefined],
      ["new name.ts", 0, 0, "Only its name changed"],
      ["p.png", 0, 0, "Not a text file"],
    ]);
    expect(parseDiff("@@ -0,0 +1,1 @@\n+hi", "new.txt")[0]).toMatchObject({
      name: "new.txt",
      added: 1,
    });
  });
});

describe("GitHub's HTML", () => {
  it("keeps the writing and drops what could run", () => {
    expect(text("<h1 onclick=x()>Hi <script>x()</script><b>you</b></h1>")).toBe(
      "<h1>Hi <b>you</b></h1>",
    );
    expect(text('<img src=x onerror="x()"><custom-tag>in</custom-tag>')).toBe(
      '<img loading="lazy" src="https://raw.githubusercontent.com/me/app/main/x">in',
    );
    expect(text('<a href="javascript:x()">a</a><iframe src="https://x"></iframe>')).toBe(
      "<a>a</a>",
    );
    expect(text('<svg><a href="https://x">x</a></svg><style>*{}</style>')).toBe("");
  });
  it("points a README's own links at the repository", () => {
    const base = { repo: "me/app", branch: "main" };
    expect(address("docs/a.md", base, "blob")).toBe(
      "https://github.com/me/app/blob/main/docs/a.md",
    );
    expect(address("/docs/a.png", base, "raw")).toBe(
      "https://raw.githubusercontent.com/me/app/main/docs/a.png",
    );
    expect(address("/me/app/actions", base, "blob")).toBe("https://github.com/me/app/actions");
    expect(address("https://x.org/a", base, "blob")).toBe("https://x.org/a");
    expect(address("http://x.org/a.png", base, "raw")).toBeNull();
    expect(address("data:text/html,x", base, "blob")).toBeNull();
  });
});

it("says when in words", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  expect(ago("2026-12-23T11:59:50Z", now)).toBe("just now");
  expect(ago("2026-12-23T09:00:00Z", now)).toBe("3 hours ago");
  expect(ago("2026-12-22T11:00:00Z", now)).toBe("yesterday");
  expect(ago("", now)).toBe("");
});
