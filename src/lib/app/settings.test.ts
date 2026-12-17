import { DEFAULT_SETTINGS, parseSettings } from "./settings";

describe("settings", () => {
  it("fills in what's missing", () => {
    const s = parseSettings(JSON.stringify({ theme: "light" }));
    expect(s.theme).toBe("light");
    expect(s.vimMode).toBe(DEFAULT_SETTINGS.vimMode);
    expect(s.profile.id).not.toBe("");
  });

  it("still reads settings written by the 3D hub's versions", () => {
    const s = parseSettings(
      JSON.stringify({ mode: "hub", room: { theme: "cabin" }, pets: [], theme: "dark" }),
    );
    expect(s.theme).toBe("dark");
    expect(s.planner).toEqual(DEFAULT_SETTINGS.planner);
  });

  it("falls back to defaults on broken JSON", () => {
    expect(parseSettings("{oops").theme).toBe(DEFAULT_SETTINGS.theme);
  });
});
