import { describe, expect, it } from "vitest";
import { duringGame } from "./game";
import { DEFAULT_GRAPHICS, type HubGraphics } from "./graphics";

const full: HubGraphics = { gpu: "full", quality: "high", onGame: "pause" };

describe("the hub while a game runs", () => {
  it("changes nothing without a game", () => {
    expect(duringGame(full, false)).toEqual({ graphics: full, hold: false });
  });

  it("pauses by default", () => {
    expect(duringGame(DEFAULT_GRAPHICS, true).hold).toBe(true);
  });

  it("draws like Processor when asked to draw lightly", () => {
    const plan = duringGame({ ...full, onGame: "light" }, true);
    expect(plan).toEqual({ graphics: { ...full, onGame: "light", gpu: "processor" }, hold: false });
  });

  it("keeps going when asked to", () => {
    expect(duringGame({ ...full, onGame: "keep" }, true)).toEqual({
      graphics: { ...full, onGame: "keep" },
      hold: false,
    });
  });

  it("leaves graphics that are off alone", () => {
    const off: HubGraphics = { ...full, gpu: "off" };
    expect(duringGame(off, true)).toEqual({ graphics: off, hold: false });
  });
});
