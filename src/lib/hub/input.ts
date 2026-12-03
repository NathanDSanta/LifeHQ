import { screenToFloor, type Vec2 } from "./movement";

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
const DEAD_ZONE = 0.25;

/** Reads keyboard and controller each frame and turns them into a direction on the floor. */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private padButtons: boolean[] = [];

  attach() {
    window.addEventListener("keydown", this.onDown);
    window.addEventListener("keyup", this.onUp);
  }

  detach() {
    window.removeEventListener("keydown", this.onDown);
    window.removeEventListener("keyup", this.onUp);
  }

  /** Direction to walk (length 0..1), or null when nothing is held. */
  direction(): Vec2 | null {
    let right = 0;
    let up = 0;
    for (const code of this.down) {
      const k = KEYS[code];
      if (k) [right, up] = [right + k[0], up + k[1]];
    }
    const pad = this.gamepad();
    if (pad && Math.hypot(pad.axes[0], pad.axes[1]) > DEAD_ZONE) {
      right += pad.axes[0];
      up -= pad.axes[1];
    }
    const length = Math.hypot(right, up);
    if (length === 0) return null;
    return screenToFloor(right / Math.max(1, length), up / Math.max(1, length));
  }

  /** True once per press of E / Enter / controller A. */
  interact(): boolean {
    return this.take("KeyE") || this.take("Enter") || this.padPressed(0);
  }

  /** True once per press of Escape / controller B. */
  back(): boolean {
    return this.take("Escape") || this.padPressed(1);
  }

  private onDown = (e: KeyboardEvent) => {
    if (isTyping(e)) return;
    if (!this.down.has(e.code)) this.pressed.add(e.code);
    this.down.add(e.code);
  };

  private onUp = (e: KeyboardEvent) => {
    this.down.delete(e.code);
  };

  private take(code: string) {
    return this.pressed.delete(code);
  }

  private gamepad(): Gamepad | null {
    return navigator.getGamepads?.().find((p) => p) ?? null;
  }

  private padPressed(button: number): boolean {
    const now = this.gamepad()?.buttons[button]?.pressed ?? false;
    const was = this.padButtons[button] ?? false;
    this.padButtons[button] = now;
    return now && !was;
  }
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return t?.tagName === "INPUT" || t?.tagName === "TEXTAREA";
}
