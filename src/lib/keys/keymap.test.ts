import { keyToken, normalizeToken, parseSequence, prettyKeys } from "./keyname";
import { matchSequence, mergeMaps, nextKeys } from "./keymap";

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
  it("writes presses the Neovim way", () => {
    expect(keyToken(ev("j"))).toBe("j");
    expect(keyToken(ev(" "))).toBe("<Space>");
    expect(keyToken(ev("k", { ctrlKey: true }))).toBe("<C-k>");
    expect(keyToken(ev("P", { ctrlKey: true, shiftKey: true }))).toBe("<C-S-p>");
    expect(keyToken(ev("ArrowLeft", { ctrlKey: true }))).toBe("<C-Left>");
  });
  it("splits sequences and tidies hand-written tokens", () => {
    expect(parseSequence("<leader>bn")).toEqual(["<leader>", "b", "n"]);
    expect(parseSequence("<leader><space>")).toEqual(["<leader>", "<Space>"]);
    expect(normalizeToken("<c-K>")).toBe("<C-k>");
    expect(normalizeToken("<s-c-P>")).toBe("<C-S-p>");
  });
  it("prints keys for people", () => {
    expect(prettyKeys("<C-S-p>")).toBe("Ctrl+Shift+P");
    expect(prettyKeys("<leader>dd")).toBe("Space d d");
  });
});

describe("keymaps", () => {
  const map = {
    "<leader>w": "save",
    "<leader>bn": "next",
    "<leader>bp": "prev",
    "<leader>b": "list",
  };

  it("finds exact maps and longer ones", () => {
    expect(matchSequence(map, ["<leader>", "w"])).toEqual({ exact: "save", longer: [] });
    const b = matchSequence(map, ["<leader>", "b"]);
    expect(b.exact).toBe("list");
    expect(b.longer.map((m) => m.action).sort()).toEqual(["next", "prev"]);
  });
  it("lets overrides add, change and remove maps", () => {
    const merged = mergeMaps(map, { "<leader>w": "", "<leader>x": "close" });
    expect(merged["<leader>w"]).toBeUndefined();
    expect(merged["<leader>x"]).toBe("close");
  });
  it("lists next keys with groups last, like which-key", () => {
    const next = nextKeys(map, ["<leader>"], (a) => a.toUpperCase());
    expect(next.map((e) => e.key)).toEqual(["w", "b"]);
    expect(next[1]).toMatchObject({ group: true, label: "Buffers" });
  });
});
