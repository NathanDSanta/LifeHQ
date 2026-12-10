import type { GpuMode } from "./graphics";

/**
 * When the hub draws. It replaces a bare requestAnimationFrame loop:
 * - active: focused, or input in the last 2 s; the mode's full frame rate
 * - ambient: visible but not focused; the lower rate, and only when something moved
 * - paused: hidden, minimized or the game guard fired; no frames at all
 * - off: the GPU mode is Off
 */
export type RenderState = "active" | "ambient" | "paused" | "off";

interface Rates {
  active: number;
  ambient: number;
}

/** Frames per second for each GPU mode. */
export const RATES: Record<Exclude<GpuMode, "off">, Rates> = {
  full: { active: 60, ambient: 30 },
  eco: { active: 30, ambient: 15 },
  processor: { active: 20, ambient: 20 },
};

/** Input keeps the hub active this long after the last key or click. */
export const ACTIVE_AFTER_INPUT = 2000;
/** In ambient, a still room is still redrawn this often (clocks, sky, daylight). */
export const STILL_REDRAW = 5000;

export interface Frame {
  /** Advance the simulation (people walk, pets wander). */
  tick: boolean;
  /** Seconds since the last tick. */
  dt: number;
}

export class RenderScheduler {
  mode: GpuMode = "eco";
  visible = true;
  focused = true;
  /** Set by the game guard. */
  held = false;
  private lastInput = -Infinity;
  private lastTick = -Infinity;
  private lastDraw = -Infinity;
  private moved = true;

  /** A key press, click or pointer move in the hub. */
  input(now: number) {
    this.lastInput = now;
  }

  /** Something changed that must be seen once, even if nothing moves (a new room, a resize). */
  invalidate() {
    this.moved = true;
  }

  /**
   * Held for a game but on screen: a change (a new room, a resize) is still
   * shown, as one still frame with time standing still.
   */
  private stillWanted() {
    return this.held && this.visible && this.mode !== "off" && this.moved;
  }

  state(now: number): RenderState {
    if (this.mode === "off") return "off";
    if (!this.visible || this.held) return "paused";
    if (this.focused || now - this.lastInput < ACTIVE_AFTER_INPUT) return "active";
    return "ambient";
  }

  /** Called on every animation frame: should the hub advance its world now? */
  frame(now: number): Frame {
    const state = this.state(now);
    if (state === "paused" && this.stillWanted()) return { tick: true, dt: 0 };
    if (state === "off" || state === "paused") return { tick: false, dt: 0 };
    const rates = RATES[this.mode as keyof typeof RATES];
    const fps = state === "active" ? rates.active : rates.ambient;
    // A little slack so a 60 Hz screen still reaches 30 fps (every second refresh).
    if (now - this.lastTick < 1000 / fps - 2) return { tick: false, dt: 0 };
    // Ticks can be far apart when ambient; cap the step so nothing jumps.
    const dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    return { tick: true, dt: Number.isFinite(dt) ? dt : 0 };
  }

  /**
   * After a tick: should that frame be drawn? `moving` says whether anything moved
   * (walking, a playing move, a camera glide, music pulsing the lights).
   * Active always draws, because idle breathing counts as movement there.
   */
  shouldDraw(now: number, moving: boolean): boolean {
    const state = this.state(now);
    if (state === "paused" && this.stillWanted()) {
      this.moved = false;
      return true;
    }
    if (state === "off" || state === "paused") return false;
    const draw = state === "active" || moving || this.moved || now - this.lastDraw >= STILL_REDRAW;
    if (draw) {
      this.lastDraw = now;
      this.moved = false;
    }
    return draw;
  }
}
