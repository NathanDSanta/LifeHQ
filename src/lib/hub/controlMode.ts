/**
 * Who moves the character.
 * - player: your keyboard, mouse or controller.
 * - roaming: the character wanders on its own.
 * - seated: sitting on a seat; stays put even when the window loses focus.
 */
export type ControlMode = "player" | "roaming" | "seated";

export type ControlEvent =
  | "input" // you pressed a key, moved a stick or clicked the floor
  | "blur" // the window lost focus
  | "sit"
  | "stand"
  | "toggleRoam"; // the Roam button

export function nextMode(mode: ControlMode, event: ControlEvent): ControlMode {
  switch (event) {
    case "input":
      return mode === "roaming" ? "player" : mode;
    case "blur":
      return mode === "seated" ? "seated" : "roaming";
    case "sit":
      return "seated";
    case "stand":
      return "player";
    case "toggleRoam":
      return mode === "roaming" ? "player" : "roaming";
  }
}
