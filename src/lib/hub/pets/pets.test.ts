import { Box3 } from "three";
import { restMood } from "../pet";
import { buildPet } from ".";
import { DEFAULT_PETS, MAX_PETS, SPECIES, STYLES, normalizePets } from "./look";
import type { PetMood } from "./types";

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

describe("pet looks", () => {
  it("keeps known pets and fixes unknown styles", () => {
    expect(normalizePets([{ species: "dog", style: "corgi" }])).toEqual([
      { species: "dog", style: "corgi" },
    ]);
    expect(normalizePets([{ species: "dog", style: "poodle" }])).toEqual([
      { species: "dog", style: "shiba" },
    ]);
  });

  it("drops unknown species and keeps at most four pets", () => {
    const many = Array.from({ length: 6 }, () => ({ species: "cat", style: "black" }));
    expect(normalizePets([{ species: "dragon", style: "red" }])).toEqual([]);
    expect(normalizePets(many)).toHaveLength(MAX_PETS);
    expect(normalizePets("nonsense")).toEqual(DEFAULT_PETS);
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

describe("pet bodies", () => {
  const moods: PetMood[] = ["idle", "walk", "sit", "sleep", "happy"];

  it("builds and animates every species and style", () => {
    for (const species of SPECIES) {
      for (const style of STYLES[species]) {
        const pet = buildPet({ species, style: style.id });
        moods.forEach((mood, i) => pet.animate({ t: i * 0.7, dt: 0.016, mood }));
        const box = new Box3().setFromObject(pet.root);
        expect(Number.isFinite(box.max.y)).toBe(true);
        expect(box.max.y).toBeGreaterThan(0.05);
        expect(pet.speed).toBeGreaterThan(0);
      }
    }
  });
});
