import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { CLIP_FOR, groundSpeed, wornStyles } from "./avatar";
import { findVariant, type Catalog, type Style } from "./kit";
import { DEFAULT_LOOK, normalizeLook } from "./look";
import { SEATED, smoothing } from "./pose";
import { PRESETS } from "./presets";
import { randomLook } from "./random";

function style(id: string, variants: string[], hides: string[] = []): Style {
  return {
    id,
    name: id,
    hides,
    glb: { female: `${id}-f.glb`, male: `${id}-m.glb` },
    materials: { female: ["A"], male: ["A"] },
    variants: variants.map((v) => ({
      id: v,
      name: v,
      thumb: null,
      tex: { female: [null], male: [null] },
    })),
  };
}

const picture = (id: string) => ({ id, name: id, tex: `${id}.webp`, thumb: null });
const KIT: Catalog = {
  bodies: {
    female: { glb: "f.glb", materials: [], anims: "f.json" },
    male: { glb: "m.glb", materials: [], anims: "m.json" },
  },
  slots: {
    hair: [style("pony", ["pony"])],
    beard: [style("goatee", ["goatee"])],
    top: [style("tee", ["tee_red", "tee_blue"], ["uBody"])],
    bottom: [style("jeans", ["jeans"], ["lBody"])],
    shoes: [style("sneakers", ["sneakers"], ["Feet"])],
    glasses: [style("round", ["round"])],
    hat: [style("bandana", ["bandana"])],
    earrings: [style("studs", ["studs"])],
  },
  face: { eyes: [picture("e1")], brows: [picture("b1")], mouth: [picture("m1")] },
};

describe("look", () => {
  it("keeps body, colours and sliders from an older saved look and dresses it by default", () => {
    const look = normalizeLook({ body: "male", skin: "#8d5a3b", height: 0.8, hair: "afro" });
    expect(look.body).toBe("male");
    expect(look.skin).toBe("#8d5a3b");
    expect(look.height).toBe(0.8);
    expect(look.outfit.top).toBe(DEFAULT_LOOK.outfit.top);
  });

  it("cleans broken values", () => {
    const look = normalizeLook({
      body: "robot",
      hairColor: "red",
      build: 7,
      outfit: { top: 5, hat: "cap" },
    });
    expect(look.body).toBe("female");
    expect(look.hairColor).toBe(DEFAULT_LOOK.hairColor);
    expect(look.build).toBe(1);
    expect(look.legs).toBe(0.5);
    expect(look.outfit).toEqual({ hat: "cap" });
  });

  it("falls back to the defaults for anything that is not a look", () => {
    expect(normalizeLook(null)).toEqual(DEFAULT_LOOK);
    expect(normalizeLook("nope")).toEqual(DEFAULT_LOOK);
  });

  it("has presets that are valid looks", () => {
    for (const p of PRESETS) expect(normalizeLook(p.look)).toEqual(p.look);
  });
});

describe("kit", () => {
  it("finds the style a colour variant belongs to", () => {
    const found = findVariant(KIT.slots.top, "tee_blue");
    expect(found?.style.id).toBe("tee");
    expect(found?.variant.id).toBe("tee_blue");
    expect(findVariant(KIT.slots.top, "nope")).toBeNull();
    expect(findVariant(KIT.slots.top, undefined)).toBeNull();
  });

  it("lists what a look wears, skipping unknown ids", () => {
    const look = normalizeLook({ outfit: { top: "tee_red", bottom: "missing", hair: "pony" } });
    expect(wornStyles(KIT, look).map((w) => w.slot)).toEqual(["hair", "top"]);
  });

  it("leaves out what another garment takes over", () => {
    const hat = { ...KIT.slots.hat[0], replaces: ["hair" as const] };
    const kit = { ...KIT, slots: { ...KIT.slots, hat: [hat] } };
    const look = normalizeLook({ outfit: { top: "tee_red", hair: "pony", hat: "bandana" } });
    expect(wornStyles(kit, look).map((w) => w.slot)).toEqual(["top", "hat"]);
  });

  it("makes random looks from the kit", () => {
    for (let i = 0; i < 20; i++) {
      const look = randomLook(KIT);
      expect(normalizeLook(look)).toEqual(look);
      expect(look.outfit.top).toMatch(/^tee_/);
      if (look.body === "female") expect(look.outfit.beard).toBeUndefined();
    }
  });
});

describe("animation", () => {
  it("has a clip for every activity", () => {
    for (const clip of Object.values(CLIP_FOR)) expect(clip).toBeTruthy();
    expect(SEATED).toContain("read");
  });

  it("smooths towards a target", () => {
    expect(smoothing(10, 0)).toBe(0);
    expect(smoothing(10, 1)).toBeCloseTo(1, 3);
  });
});

describe("walking speed", () => {
  it("is how fast the foot moves back while it is on the ground", () => {
    // On the ground for 5 samples moving 0.1 m each, then lifted and swung forwards.
    const spots = [0, 0.1, 0.2, 0.3, 0.4].map((z) => new Vector3(0, 0, -z));
    spots.push(new Vector3(0, 0.2, -0.2), new Vector3(0, 0.2, 0));
    expect(groundSpeed(spots, 0.1)).toBeCloseTo(1);
  });

  it("is zero without samples on the ground", () => {
    expect(groundSpeed([new Vector3(0, 1, 0)], 0.1)).toBe(0);
  });
});
