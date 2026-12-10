import { SLOT_DEFS } from "./catalog";
import { normalizeRoom } from "./choice";
import { THEME_IDS, VARIANT_IDS } from "./ids";
import { THEMES } from "./themes";

describe("room ids", () => {
  it("list every theme, in catalog order", () => {
    expect([...THEME_IDS]).toEqual(THEMES.map((t) => t.id));
  });
  it("list every furniture piece of every slot", () => {
    for (const def of SLOT_DEFS) expect(VARIANT_IDS[def.id]).toEqual(def.variants.map((v) => v.id));
  });
});

describe("normalizeRoom", () => {
  it("keeps known picks and drops unknown ones", () => {
    const room = normalizeRoom({ theme: "cabin", picks: { bed: "bunk", sofa: "nope", rug: 3 } });
    expect(room).toEqual({ theme: "cabin", picks: { bed: "bunk" } });
  });
  it("falls back to the first theme", () => {
    expect(normalizeRoom({ theme: "castle" }).theme).toBe("bedroom");
    expect(normalizeRoom(undefined)).toEqual({ theme: "bedroom", picks: {} });
  });
});
