import { restMood } from "../pet";
import { clipFor } from ".";
import { DEFAULT_PETS, KINDS, MAX_PETS, newPet, normalizePets } from "./look";
import { recolour, toHsv, toRgb } from "./recolour";

describe("pet looks", () => {
  it("keeps known pets and fixes unknown coats", () => {
    expect(normalizePets([{ kind: "fox", coat: "arctic" }])).toEqual([newPet("fox", "arctic")]);
    expect(normalizePets([{ kind: "fox", coat: "pink" }])).toEqual([newPet("fox")]);
  });

  it("turns pets saved by older versions into the closest animal", () => {
    expect(normalizePets([{ species: "bird", style: "canary", size: 0.2 }])).toEqual([
      { kind: "parrot", coat: "own", size: 0.2 },
    ]);
  });

  it("keeps size in range", () => {
    expect(normalizePets([{ kind: "cat", size: 3 }])[0].size).toBe(1);
    expect(normalizePets([newPet("cat")])[0].size).toBe(0.5);
  });

  it("drops unknown animals and keeps at most four pets", () => {
    const many = Array.from({ length: 6 }, () => ({ kind: "cat" }));
    expect(normalizePets([{ kind: "dragon" }, null])).toEqual([]);
    expect(normalizePets(many)).toHaveLength(MAX_PETS);
    expect(normalizePets("nonsense")).toEqual(DEFAULT_PETS);
  });

  it("gives every animal a classic coat first", () => {
    for (const kind of KINDS) expect(kind.coats[0].tone).toBeUndefined();
  });
});

describe("pet behaviour", () => {
  it("plays when you dance and naps when you sleep", () => {
    expect(restMood(1, "dance")).toBe("happy");
    expect(restMood(1, "lie")).toBe("idle");
    expect(restMood(3, "lie")).toBe("sleep");
  });

  it("sits down after a while and naps after a long wait", () => {
    expect(restMood(1, "idle")).toBe("idle");
    expect(restMood(8, "idle")).toBe("sit");
    expect(restMood(30, "idle")).toBe("sleep");
  });
});

describe("pet animations", () => {
  it("picks the animation for a mood", () => {
    expect(clipFor("plush", "happy", ["idle", "jump"])?.name).toBe("jump");
    expect(clipFor("cube", "sleep", ["static"])?.name).toBe("static");
  });

  it("lets the owl fly when it has no run", () => {
    expect(clipFor("plush", "run", ["walk", "fly"])?.name).toBe("fly");
    expect(clipFor("plush", "run", ["walk"])).toBeUndefined();
  });
});

describe("coats", () => {
  const orange = [240, 160, 70, 255];
  const white = [250, 245, 235, 255];

  it("repaints fur and leaves other colours alone", () => {
    const data = new Uint8ClampedArray([...orange, ...white]);
    recolour(data, 2, { hue: [12, 42] }, { hue: 225, rich: 0.2, light: 0.7 });
    const [h, s] = toHsv(data[0], data[1], data[2]);
    expect(Math.round(h)).toBe(225);
    expect(s).toBeLessThan(0.2);
    expect([...data.slice(4)]).toEqual(white);
  });

  it("keeps the eyes", () => {
    const data = new Uint8ClampedArray(orange);
    recolour(data, 1, { hue: [12, 42], keep: [[0, 0, 0.1]] }, { hue: 225, rich: 1, light: 1 });
    expect([...data]).toEqual(orange);
  });

  it("converts colours there and back", () => {
    expect(toRgb(...toHsv(240, 160, 70))).toEqual([240, 160, 70]);
  });
});
