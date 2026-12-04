import { DEFAULT_LOOK } from "../hub/avatar/look";
import { DEFAULT_PETS } from "../hub/pets/look";
import { parseSettings } from "./settings";

describe("settings", () => {
  it("turns the old capsule and blob into the built-in character and pets", () => {
    const s = parseSettings(JSON.stringify({ hubCharacter: "capsule", pet: "blob" }));
    expect(s.hubCharacter).toBe("builtin");
    expect(s.pet).toBe("builtin");
    expect(s.avatar).toEqual(DEFAULT_LOOK);
    expect(s.pets).toEqual(DEFAULT_PETS);
  });

  it("keeps a Blender character and cleans a saved look", () => {
    const s = parseSettings(
      JSON.stringify({
        hubCharacter: "knight",
        avatar: { outfit: { hair: "semi_afro" }, skin: "nope" },
        pets: [],
      }),
    );
    expect(s.hubCharacter).toBe("knight");
    expect(s.avatar.outfit.hair).toBe("semi_afro");
    expect(s.avatar.skin).toBe(DEFAULT_LOOK.skin);
    expect(s.pets).toEqual([]);
  });

  it("keeps hub pop-up choices, board pictures and the place", () => {
    const s = parseSettings(
      JSON.stringify({
        hubPanels: { music: ["playing", "bogus"] },
        boardPictures: ["Gallery/cat.png", 4],
        place: { name: "Lisbon", lat: 38.7, lon: -9.1 },
      }),
    );
    expect(s.hubPanels).toEqual({ music: ["playing"] });
    expect(s.boardPictures).toEqual(["Gallery/cat.png"]);
    expect(s.place?.name).toBe("Lisbon");
    expect(parseSettings("{}").place).toBeNull();
  });

  it("falls back to defaults on broken JSON", () => {
    expect(parseSettings("{oops").avatar).toEqual(DEFAULT_LOOK);
  });
});
