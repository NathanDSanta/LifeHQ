import { MemoryStore } from "../fs/memoryStore";
import { Vault } from "./vault";

function makeVault(seed: Record<string, string> = {}) {
  const store = new MemoryStore(seed);
  return { store, vault: new Vault(store) };
}

describe("daily notes", () => {
  it("creates today's note once, from the template", async () => {
    const { vault, store } = makeVault();
    const day = new Date(2026, 11, 3);
    const path = await vault.openDaily(day);
    expect(path).toBe("Diary/2026/12 December/2026-12-03.md");
    await store.write(path, "my words");
    await vault.openDaily(day);
    expect(await store.read(path)).toBe("my words");
  });
});

describe("folder index toggle", () => {
  it("adds Index.md listing notes and keeps it up to date", async () => {
    const { vault, store } = makeVault({ "Books/Dune.md": "# Dune" });
    await vault.enableIndex("Books");
    expect(await store.read("Books/Index.md")).toContain("- [[Dune]]");

    await vault.createNote("Books", "Hyperion");
    expect(await store.read("Books/Index.md")).toContain("- [[Hyperion]]");
  });

  it("links an indexed sub-folder from its parent index", async () => {
    const { vault, store } = makeVault({ "Diary/2026/a.md": "" });
    await vault.enableIndex("Diary");
    await vault.enableIndex("Diary/2026");
    expect(await store.read("Diary/Index.md")).toContain("[[Diary/2026/Index|2026]]");
  });

  it("refuses to delete an index holding your own text unless forced", async () => {
    const { vault, store } = makeVault({ "Books/Dune.md": "" });
    await vault.enableIndex("Books");
    const own = (await store.read("Books/Index.md")) + "\nMy favourite shelf.\n";
    await store.write("Books/Index.md", own);

    expect(await vault.disableIndex("Books")).toBe(false);
    expect(await vault.isIndexed("Books")).toBe(true);
    expect(await vault.disableIndex("Books", true)).toBe(true);
    expect(await vault.isIndexed("Books")).toBe(false);
  });
});

describe("links", () => {
  it("finds backlinks by note title", async () => {
    const { vault } = makeVault({
      "People/Ana Ruiz.md": "# Ana",
      "Diary/d.md": "Lunch with [[Ana Ruiz|Ana]]",
      "Other.md": "nothing",
    });
    const back = await vault.backlinks("People/Ana Ruiz.md");
    expect(back.map((n) => n.path)).toEqual(["Diary/d.md"]);
  });
});

describe("renaming and moving", () => {
  it("renames a note and updates links to it, keeping headings and labels", async () => {
    const { vault, store } = makeVault({
      "Ideas.md": "# Ideas",
      "Home.md": "See [[Ideas]], [[ideas#Big|the big one]] and ![[Ideas]]. Not [[Ideas 2]].",
    });
    await vault.rename("Ideas.md", "Plans.md");
    expect(await store.exists("Ideas.md")).toBe(false);
    expect(await store.read("Home.md")).toBe(
      "See [[Plans]], [[Plans#Big|the big one]] and ![[Plans]]. Not [[Ideas 2]].",
    );
  });

  it("moves a folder and fixes links that used its path", async () => {
    const { vault, store } = makeVault({
      "Work/Plan.md": "",
      "Work/pic.png": "",
      "Home.md": "[[Work/Plan]] [[Plan]] ![[Work/pic.png]]",
    });
    await vault.rename("Work", "Archive/Work");
    expect(await store.read("Home.md")).toBe(
      "[[Archive/Work/Plan]] [[Plan]] ![[Archive/Work/pic.png]]",
    );
    expect(await store.exists("Archive/Work/Plan.md")).toBe(true);
  });

  it("refuses to overwrite", async () => {
    const { vault } = makeVault({ "a.md": "", "b.md": "" });
    await expect(vault.rename("a.md", "b.md")).rejects.toThrow();
  });
});

describe("trash", () => {
  it("moves notes to .trash, keeps a second copy apart, and restores them", async () => {
    const { vault, store } = makeVault({ "Notes/a.md": "one" });
    const first = await vault.trash("Notes/a.md");
    expect(first).toBe(".trash/Notes/a.md");
    expect((await vault.allNotes()).map((n) => n.path)).toEqual([]);
    await store.write("Notes/a.md", "two");
    const second = await vault.trash("Notes/a.md");
    expect(second).not.toBe(first);
    expect(second).toMatch(/^\.trash\/Notes\/a \d{4}-\d{2}-\d{2} \d{6}\.md$/);
    await vault.restore(first, "Notes/a.md");
    expect(await store.read("Notes/a.md")).toBe("one");
    await vault.emptyTrash();
    expect(await store.exists(".trash")).toBe(false);
  });

  it("lists every visible file, pictures too", async () => {
    const { vault } = makeVault({ "a.md": "", "Pics/b.png": "", ".lifehq/settings.json": "" });
    expect(await vault.allFiles()).toEqual(["Pics/b.png", "a.md"]);
  });

  it("makes empty folders that show up in the list", async () => {
    const { vault } = makeVault();
    await vault.createFolder("Projects/New");
    expect(await vault.list("")).toEqual([{ path: "Projects", name: "Projects", isDir: true }]);
    expect((await vault.list("Projects"))[0].isDir).toBe(true);
  });
});
