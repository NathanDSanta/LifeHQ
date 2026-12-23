import { app } from "../app/state.svelte";
import { flash } from "../editor/flash.svelte";
import { dialog } from "../ui/dialog.svelte";
import { closeTopLayer, hasLayers } from "../ui/layers";
import { contextMenu } from "../ui/menu.svelte";
import { runAction } from "./actions";
import { DEFAULT_KEYS, mergeMaps, type KeyMap } from "./keymap";
import { isModifierOnly, keyToken, prettyKeys } from "./keyname";

/** What still makes sense with a window open on top of the app. */
const OVER_LAYERS = /^(palette|quickadd|view|diary\.today)/;

/** Turns key presses into actions. */
class Keys {
  /** Set while Settings waits for a new shortcut: gets the next press instead of running it. */
  recorder: ((token: string) => void) | null = null;

  get map(): KeyMap {
    return mergeMaps(DEFAULT_KEYS, app.settings.keymaps);
  }

  /** The shortcut of an action, for menus and tooltips: "Ctrl+K", or "". */
  hint(action: string): string {
    const token = Object.entries(this.map).find(([, id]) => id === action)?.[0];
    return token ? prettyKeys(token) : "";
  }

  /** The window's keydown handler, in the capture phase so it runs before the editor. */
  handle = (event: KeyboardEvent) => {
    if (isModifierOnly(event)) return;
    if (this.recorder) {
      stop(event);
      return this.recorder(keyToken(event));
    }
    if (flash.key(event)) return stop(event);
    // Menus and questions handle their own keys.
    if (contextMenu.current || dialog.current) return;
    if (event.key === "Escape" && closeTopLayer()) return stop(event);
    const action = this.map[keyToken(event)];
    if (!action) return;
    if (hasLayers() && !OVER_LAYERS.test(action)) {
      if (action !== "tab.close") return;
      stop(event);
      return void closeTopLayer();
    }
    stop(event);
    runAction(action);
  };
}

function stop(event: KeyboardEvent) {
  event.preventDefault();
  event.stopPropagation();
}

export const keys = new Keys();
