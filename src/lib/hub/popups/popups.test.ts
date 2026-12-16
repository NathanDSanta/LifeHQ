import { describe, expect, it } from "vitest";
import { MemoryStore } from "../../fs/memoryStore";
import { GALLERY, importPictures, listPictures, safeName } from "./gallery";
import { normalizePanels, panelsFor } from "./panels";

describe("furniture panels", () => {
  it("uses the defaults until you choose", () => {
    expect(panelsFor("music", {})).toEqual(["playing"]);
    expect(panelsFor("diary", {})).toEqual(["computer", "papers"]);
    expect(panelsFor("board", { board: ["pictures", "clock"] })).toEqual(["pictures", "clock"]);
  });

  it("drops unknown furniture and panels from saved choices", () => {
    const raw = { music: ["playing", "laser"], sofa: ["papers"], desk: "computer", tasks: [] };
    expect(normalizePanels(raw)).toEqual({ music: ["playing"] });
    expect(normalizePanels("nope")).toEqual({});
  });
});

describe("gallery", () => {
  const picture = (name: string) => new File([new Uint8Array([1, 2, 3])], name);

  it("imports pictures and skips other files", async () => {
    const store = new MemoryStore();
    const added = await importPictures(store, [picture("cat.png"), picture("notes.txt")]);
    expect(added).toEqual([`${GALLERY}/cat.png`]);
    expect(await listPictures(store)).toEqual([`${GALLERY}/cat.png`]);
  });

  it("never overwrites a picture with the same name", async () => {
    const store = new MemoryStore();
    await importPictures(store, [picture("cat.png")]);
    const added = await importPictures(store, [picture("cat.png")]);
    expect(added).toEqual([`${GALLERY}/cat (2).png`]);
  });

  it("is empty before anything is imported", async () => {
    expect(await listPictures(new MemoryStore())).toEqual([]);
  });

  it("makes names safe for any disk", () => {
    expect(safeName("a/b:c?.jpg")).toBe("a-b-c-.jpg");
  });
});
