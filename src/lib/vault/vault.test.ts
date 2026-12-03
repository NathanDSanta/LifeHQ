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
