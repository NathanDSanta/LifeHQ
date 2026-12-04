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
      JSON.stringify({ hubCharacter: "knight", avatar: { hair: "afro" }, pets: [] }),
    );
    expect(s.hubCharacter).toBe("knight");
    expect(s.avatar.hair).toBe("afro");
    expect(s.pets).toEqual([]);
  });

  it("falls back to defaults on broken JSON", () => {
    expect(parseSettings("{oops").avatar).toEqual(DEFAULT_LOOK);
  });
});
