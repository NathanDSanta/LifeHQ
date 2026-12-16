import { DEFAULT_GRAPHICS, normalizeGraphics } from "./graphics";
import { PRESETS, presetFor } from "./quality";
import { ACTIVE_AFTER_INPUT, RenderScheduler, STILL_REDRAW } from "./scheduler";

describe("hub graphics settings", () => {
  it("default to Eco, automatic quality and pausing for games", () => {
    expect(normalizeGraphics(undefined)).toEqual(DEFAULT_GRAPHICS);
    expect(DEFAULT_GRAPHICS).toEqual({ gpu: "eco", quality: "auto", onGame: "pause" });
  });
  it("reset only the fields they do not know", () => {
    expect(normalizeGraphics({ gpu: "turbo", quality: "high", onGame: 3 })).toEqual({
      gpu: "eco",
      quality: "high",
      onGame: "pause",
    });
  });
});

describe("quality presets", () => {
  it("follow the GPU mode on auto", () => {
    expect(presetFor("full", "auto")).toBe("high");
    expect(presetFor("eco", "auto")).toBe("balanced");
  });
  it("keep Processor on Light whatever was picked", () => {
    expect(presetFor("processor", "high")).toBe("light");
  });
  it("honour a picked preset", () => {
    expect(presetFor("full", "light")).toBe("light");
    expect(presetFor("eco", "high")).toBe("high");
  });
  it("draw fewer pixels and no sun shadows on Light", () => {
    expect(PRESETS.light.scale).toBeLessThan(1);
    expect(PRESETS.light.shadowMap).toBe(0);
    expect(PRESETS.high.liveShadows).toBe(true);
  });
});

/** Runs the scheduler over `ms` of 60 Hz frames and counts ticks and draws. */
function run(s: RenderScheduler, from: number, ms: number, moving = false) {
  let ticks = 0;
  let draws = 0;
  for (let i = 0; i < Math.round((ms * 60) / 1000); i++) {
    const t = from + (i * 1000) / 60;
    if (!s.frame(t).tick) continue;
    ticks++;
    if (s.shouldDraw(t, moving)) draws++;
  }
  return { ticks, draws };
}

describe("render scheduler", () => {
  it("is active while focused and ambient when not", () => {
    const s = new RenderScheduler();
    expect(s.state(0)).toBe("active");
    s.focused = false;
    expect(s.state(10_000)).toBe("ambient");
  });
  it("stays active for a moment after input, even unfocused", () => {
    const s = new RenderScheduler();
    s.focused = false;
    s.input(1000);
    expect(s.state(1000 + ACTIVE_AFTER_INPUT - 1)).toBe("active");
    expect(s.state(1000 + ACTIVE_AFTER_INPUT + 1)).toBe("ambient");
  });
  it("pauses when hidden or held by the game guard, and stops when off", () => {
    const s = new RenderScheduler();
    s.visible = false;
    expect(s.state(0)).toBe("paused");
    s.visible = true;
    s.held = true;
    expect(s.state(0)).toBe("paused");
    // Held: only the change waiting to be seen is drawn, once, with time standing still.
    expect(run(s, 0, 1000, true)).toEqual({ ticks: 1, draws: 1 });
    expect(run(s, 1000, 1000, true)).toEqual({ ticks: 0, draws: 0 });
    s.invalidate();
    expect(s.frame(2000)).toEqual({ tick: true, dt: 0 });
    expect(s.shouldDraw(2000, true)).toBe(true);
    expect(run(s, 2001, 1000, true).draws).toBe(0);
    s.mode = "off";
    expect(s.state(0)).toBe("off");
  });
  it("runs each mode at its frame rate", () => {
    const full = new RenderScheduler();
    full.mode = "full";
    expect(run(full, 0, 1000).ticks).toBeGreaterThanOrEqual(59);
    const eco = new RenderScheduler();
    expect(run(eco, 0, 1000).ticks).toBe(30);
    const cpu = new RenderScheduler();
    cpu.mode = "processor";
    expect(run(cpu, 0, 1000).ticks).toBe(20);
  });
  it("in ambient, ticks at the lower rate but draws only when something moves", () => {
    const s = new RenderScheduler();
    s.focused = false;
    run(s, 0, 100); // the first frame is always drawn
    const still = run(s, 100, 1000);
    expect(still.ticks).toBe(15);
    expect(still.draws).toBe(0);
    expect(run(s, 1100, 1000, true).draws).toBe(15);
  });
  it("still redraws a still room now and then, and after an invalidate", () => {
    const s = new RenderScheduler();
    s.focused = false;
    run(s, 0, 100);
    expect(run(s, 100, STILL_REDRAW + 200).draws).toBe(1);
    s.invalidate();
    expect(run(s, 10_000, 100).draws).toBe(1);
  });
  it("caps the time step so a long pause never makes things jump", () => {
    const s = new RenderScheduler();
    s.frame(0);
    expect(s.frame(5000).dt).toBe(0.1);
  });
});
