import { app } from "../app/state.svelte";
import { ui } from "../app/ui.svelte";
import { notify } from "../cmdline/notify.svelte";
import { cmdline } from "../cmdline/cmdline.svelte";
import { flash } from "../editor/flash.svelte";
import { contextMenu } from "../ui/menu.svelte";
import { dialog } from "../ui/dialog.svelte";
import { describe, runAction } from "./actions";
import { isModifierOnly, keyToken } from "./keyname";
import {
  DEFAULT_CTRL,
  DEFAULT_LEADER,
  DEFAULT_VIM_GLOBAL,
  matchSequence,
  mergeMaps,
  nextKeys,
  type KeyMap,
} from "./keymap";

/** Like Vim's timeoutlen: how long to wait when a map could still grow ("<leader>b" vs "<leader>bn"). */
const TIMEOUT_MS = 1000;

/**
 * Turns key presses into actions. With vim mode on, <Space> starts a leader sequence and
 * the cheatsheet shows straight away (which-key with delay = 0). With it off, Ctrl shortcuts apply.
 */
class Keys {
  /** Keys typed after <leader>, or null when no leader sequence is in progress. */
  pending = $state<string[] | null>(null);
  /** Keys typed in the app's own normal mode, e.g. "g" waiting for "t". */
  private chord: string[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  get leaderMap(): KeyMap {
    return mergeMaps(DEFAULT_LEADER, app.settings.keymaps.leader);
  }

  get ctrlMap(): KeyMap {
    const overrides = app.settings.keymaps.ctrl;
    return app.settings.vimMode
      ? mergeMaps(DEFAULT_VIM_GLOBAL, overrides)
      : mergeMaps(DEFAULT_CTRL, overrides);
  }

  /** What the cheatsheet shows for the keys typed so far. */
  get cheatsheet() {
    return this.pending ? nextKeys(this.leaderMap, ["<leader>", ...this.pending], describe) : [];
  }

  startLeader() {
    this.pending = [];
  }

  cancel() {
    clearTimeout(this.timer);
    this.pending = null;
  }

  /** The window's keydown handler, in the capture phase so it runs before the editor. */
  handle = (event: KeyboardEvent) => {
    if (app.settings.mode !== "normal" || isModifierOnly(event)) return;
    if (flash.key(event)) return stop(event);
    // Open menus, dialogs and the cmdline handle their own keys.
    if (cmdline.open || contextMenu.current || dialog.current || ui.settingsOpen) return;
    if (this.pending) return this.leaderKey(event);
    const action = this.ctrlMap[keyToken(event)];
    if (action) {
      stop(event);
      return runAction(action);
    }
    if (app.settings.vimMode && this.wantsNormalKey(event)) this.normalKey(event);
  };

  /** App keys apply outside inputs, and <C-w> window moves also apply in a note's normal mode. */
  private wantsNormalKey(event: KeyboardEvent): boolean {
    if (!isTyping(event.target)) return true;
    const inNote = (event.target as HTMLElement).closest(".cm-editor") !== null;
    const windowKey = this.chord.length > 0 || keyToken(event) === "<C-w>";
    return inNote && windowKey && ui.vimMode !== "insert";
  }

  private leaderKey(event: KeyboardEvent) {
    stop(event);
    clearTimeout(this.timer);
    if (event.key === "Escape") return this.cancel();
    if (event.key === "Backspace") {
      this.pending = this.pending!.length ? this.pending!.slice(0, -1) : null;
      return;
    }
    const typed = [...this.pending!, keyToken(event)];
    const match = matchSequence(this.leaderMap, ["<leader>", ...typed]);
    if (match.exact && !match.longer.length) return this.finish(match.exact);
    if (!match.longer.length) {
      this.cancel();
      return notify.show(`No mapping for <leader>${typed.join("")}`, "warn");
    }
    this.pending = typed;
    if (match.exact) this.timer = setTimeout(() => this.finish(match.exact!), TIMEOUT_MS);
  }

  private finish(action: string) {
    this.cancel();
    runAction(action);
  }

  /** Normal mode outside a note: <Space>, ":" and a few window keys, as in Vim. */
  private normalKey(event: KeyboardEvent) {
    const token = keyToken(event);
    const typed = [...this.chord, token];
    const seq = typed.join("");
    this.chord = [];
    const action = NORMAL_KEYS[seq];
    if (action) {
      stop(event);
      return action === "leader" ? this.startLeader() : runAction(action);
    }
    if (Object.keys(NORMAL_KEYS).some((k) => k.startsWith(seq) && k !== seq)) {
      stop(event);
      this.chord = typed;
    }
  }
}

/** Keys of the app's normal mode when no note has the focus. */
const NORMAL_KEYS: Record<string, string> = {
  "<Space>": "leader",
  ":": "cmdline.open",
  "/": "search.notes",
  gt: "tab.next",
  gT: "tab.prev",
  "<C-w>h": "pane.left",
  "<C-w>l": "pane.right",
  "<C-w>k": "pane.up",
  "<C-w>j": "pane.down",
  "<C-w>v": "pane.vsplit",
  "<C-w>s": "pane.hsplit",
  "<C-w>c": "pane.close",
  "<C-w>q": "tab.close",
};

function stop(event: KeyboardEvent) {
  event.preventDefault();
  event.stopPropagation();
}

/** Inputs and the note editor take their own keys. */
function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return Boolean(el.closest("input, textarea, select, [contenteditable=true], .cm-editor"));
}

export const keys = new Keys();
