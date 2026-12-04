import { Box3 } from "three";
import { restMood } from "../pet";
import { buildPet } from ".";
import { DEFAULT_PETS, MAX_PETS, SPECIES, STYLES, newPet, normalizePets } from "./look";
import type { PetMood } from "./types";

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

describe("pet looks", () => {
  it("keeps known pets and fixes unknown styles", () => {
    expect(normalizePets([{ species: "dog", style: "corgi" }])).toEqual([newPet("dog", "corgi")]);
    expect(normalizePets([{ species: "dog", style: "poodle" }])).toEqual([newPet("dog", "shiba")]);
  });

  it("keeps size and collar in range", () => {
    const [pet] = normalizePets([{ species: "cat", style: "black", size: 3, collar: "red" }]);
    expect(pet.size).toBe(1);
    expect(pet.collar).toBe("none");
    expect(normalizePets([newPet("cat")])[0].size).toBe(0.5);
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
        const pet = buildPet({ ...newPet(species, style.id), collar: "#e63946" });
        moods.forEach((mood, i) => pet.animate({ t: i * 0.7, dt: 0.016, mood }));
        const box = new Box3().setFromObject(pet.root);
        expect(Number.isFinite(box.max.y)).toBe(true);
        expect(box.max.y).toBeGreaterThan(0.05);
        expect(pet.speed).toBeGreaterThan(0);
      }
    }
  });

  it("grows with the size slider", () => {
    const height = (size: number) =>
      new Box3().setFromObject(buildPet({ ...newPet("dog"), size }).root).max.y;
    expect(height(1)).toBeGreaterThan(height(0) * 1.3);
  });
});
