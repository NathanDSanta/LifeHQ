import { ACTIONS } from "./actions";
import { DEFAULT_KEYS, mergeMaps, rebind } from "./keymap";
import { keyToken, prettyKeys } from "./keyname";

const ev = (key: string, mods: Partial<KeyboardEvent> = {}) =>
  ({
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...mods,
  }) as KeyboardEvent;

describe("key names", () => {
  it("writes presses as tokens", () => {
    expect(keyToken(ev("j"))).toBe("j");
    expect(keyToken(ev("J", { shiftKey: true }))).toBe("J");
    expect(keyToken(ev("k", { ctrlKey: true }))).toBe("<C-k>");
    expect(keyToken(ev("P", { ctrlKey: true, shiftKey: true }))).toBe("<C-S-p>");
    expect(keyToken(ev("ArrowLeft", { altKey: true }))).toBe("<A-Left>");
    expect(keyToken(ev("F3", { shiftKey: true }))).toBe("<S-F3>");
  });
  it("prints keys for people", () => {
    expect(prettyKeys("<C-S-p>")).toBe("Ctrl+Shift+P");
    expect(prettyKeys("<C-Bslash>")).toBe("Ctrl+\\");
    expect(prettyKeys("<C-->")).toBe("Ctrl+-");
    expect(prettyKeys("<F3>")).toBe("F3");
  });
});

describe("shortcuts", () => {
  it("only points at actions that exist", () => {
    const ids = new Set(ACTIONS.map((a) => a.id));
    for (const id of Object.values(DEFAULT_KEYS)) expect(ids).toContain(id);
  });
  it("moves an action to another key, and back to nothing changed", () => {
    const moved = rebind({}, "note.new", "<C-y>");
    expect(mergeMaps(DEFAULT_KEYS, moved)["<C-n>"]).toBeUndefined();
    expect(mergeMaps(DEFAULT_KEYS, moved)["<C-y>"]).toBe("note.new");
    expect(rebind(moved, "note.new", "<C-n>")).toEqual({});
    expect(mergeMaps(DEFAULT_KEYS, rebind({}, "note.new", null))["<C-n>"]).toBeUndefined();
  });
});
