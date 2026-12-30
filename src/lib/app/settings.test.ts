import { DEFAULT_SETTINGS, parseSettings } from "./settings";

describe("settings", () => {
  it("fills in what's missing", () => {
    const s = parseSettings(
      JSON.stringify({ design: 2, theme: "light", keymaps: { "<C-y>": "x" } }),
    );
    expect(s.theme).toBe("light");
    expect(s.keymaps).toEqual({ "<C-y>": "x" });
    expect(s.planner).toEqual(DEFAULT_SETTINGS.planner);
  });

  it("reads settings from before the redesign, dropping their keys and folder colours", () => {
    const s = parseSettings(
      JSON.stringify({
        vimMode: true,
        theme: "light",
        folderColors: "aurora",
        keymaps: { leader: { "<leader>w": "x" }, ctrl: {} },
        planner: { gap: 25 },
      }),
    );
    expect(s).toMatchObject({ theme: "light", folderColors: "off", keymaps: {} });
    expect(s.planner.gap).toBe(25);
  });

  it("keeps diary names that work and drops those that don't", () => {
    const named = (diaryNames: unknown) =>
      parseSettings(JSON.stringify({ design: 2, diaryNames })).diaryNames;
    expect(named(["YYYY-MM-DD", "nonsense", 4])).toEqual(["YYYY-MM-DD"]);
    expect(named([])).toEqual(DEFAULT_SETTINGS.diaryNames);
    expect(named(null)).toEqual(DEFAULT_SETTINGS.diaryNames);
  });

  it("falls back to defaults on broken JSON", () => {
    expect(parseSettings("{oops").theme).toBe(DEFAULT_SETTINGS.theme);
  });
});
