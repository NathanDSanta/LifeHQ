import { DEFAULT_LOOK } from "../hub/avatar/look";
import { DEFAULT_PETS } from "../hub/pets/look";
import { parseSettings } from "./settings";

describe("settings", () => {
  it("cleans a saved look and room", () => {
    const s = parseSettings(
      JSON.stringify({
        avatar: { outfit: { hair: "semi_afro" }, skin: "nope" },
        pets: [],
        room: { theme: "cabin", picks: { sofa: "pink", bed: "nope" } },
      }),
    );
    expect(s.avatar.outfit.hair).toBe("semi_afro");
    expect(s.avatar.skin).toBe(DEFAULT_LOOK.skin);
    expect(s.pets).toEqual([]);
    expect(s.room).toEqual({ theme: "cabin", picks: { sofa: "pink" } });
    expect(parseSettings("{}").room.theme).toBe("bedroom");
    expect(parseSettings("{}").pets).toEqual(DEFAULT_PETS);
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
