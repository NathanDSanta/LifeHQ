import { describe, expect, it } from "vitest";
import {
  childRange,
  folderColor,
  hueOf,
  isPalette,
  oklchToRgb,
  paletteRange,
} from "./folderColors";

describe("folder colours", () => {
  it("gives each folder its own slice of the gradient", () => {
    const range = paletteRange("aurora")!;
    const hues = [0, 1, 2].map((i) => hueOf(childRange(range, i, 3)));
    expect(new Set(hues).size).toBe(3);
    // Aurora runs from violet down to green, so the hues fall.
    expect(hues[0]).toBeGreaterThan(hues[1]);
    expect(hues[1]).toBeGreaterThan(hues[2]);
  });

  it("keeps a folder's children inside its own slice", () => {
    const parent = childRange([0, 300], 1, 3); // 100..200
    const children = [0, 1, 2, 3].map((i) => hueOf(childRange(parent, i, 4)));
    for (const hue of children) {
      expect(hue).toBeGreaterThanOrEqual(100);
      expect(hue).toBeLessThanOrEqual(200);
    }
  });

  it("wraps hues past 360 round the wheel", () => {
    expect(hueOf([400, 440])).toBe(60);
  });

  it("uses theme variables, and plain colours for single-colour palettes", () => {
    expect(folderColor("aurora", [300, 200])).toBe("oklch(var(--folder-l) var(--folder-c) 250)");
    expect(folderColor("accent", [300, 200])).toBe("var(--accent)");
    expect(folderColor("off", null)).toBe("var(--muted)");
  });

  it("recognises palette names", () => {
    expect(isPalette("sunset")).toBe(true);
    expect(isPalette("neon")).toBe(false);
  });
});

describe("oklch to rgb", () => {
  it("matches known colours", () => {
    expect(oklchToRgb(1, 0, 0)).toBe("rgb(255, 255, 255)");
    expect(oklchToRgb(0, 0, 0)).toBe("rgb(0, 0, 0)");
    // oklch(0.628 0.2577 29.23) is pure red.
    expect(oklchToRgb(0.628, 0.2577, 29.23)).toBe("rgb(255, 0, 0)");
  });
});
