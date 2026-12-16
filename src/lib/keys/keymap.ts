import { parseSequence } from "./keyname";

/** Maps a key sequence (Neovim notation) to an action id. An empty id unmaps a default. */
export type KeyMap = Record<string, string>;

/** Your own changes on top of the defaults, saved in settings. */
export interface KeymapOverrides {
  leader: KeyMap;
  ctrl: KeyMap;
}

/**
 * Leader maps, after Alyosha's Neovim config (space leader, which-key with no delay):
 * <leader>w/q save and quit, <leader>v/h splits, <leader>b buffers, <leader>o Oil, <leader>y/p clipboard.
 * App features get their own groups.
 */
export const DEFAULT_LEADER: KeyMap = {
  "<leader>w": "file.save",
  "<leader>q": "tab.close",
  "<leader>v": "pane.vsplit",
  "<leader>h": "pane.hsplit",
  "<leader>be": "note.new",
  "<leader>bn": "tab.next",
  "<leader>bp": "tab.prev",
  "<leader>bc": "tab.close",
  "<leader>bs": "file.saveAs",
  "<leader>oo": "sidebar.files",
  "<leader>of": "search.notes",
  "<leader>y": "clip.copy",
  "<leader>Y": "clip.copyLine",
  "<leader>p": "clip.paste",
  "<leader><Space>": "search.notes",
  "<leader>:": "cmdline.open",
  "<leader>?": "help.keys",
  "<leader>e": "sidebar.toggle",
  "<leader>dd": "diary.today",
  "<leader>dn": "diary.next",
  "<leader>dp": "diary.prev",
  "<leader>dt": "diary.stamp",
  "<leader>ad": "view.dashboard",
  "<leader>at": "view.tasks",
  "<leader>am": "view.music",
  "<leader>as": "view.settings",
  "<leader>ah": "view.hub",
  "<leader>ag": "view.graph",
  "<leader>aw": "view.map",
  "<leader>ap": "view.planner",
  "<leader>ay": "view.hobbies",
  "<leader>ab": "view.board",
  "<leader>al": "graph.local",
  "<leader>au": "profile.open",
  "<leader>sf": "sidebar.files",
  "<leader>tt": "view.tasks",
  "<leader>tx": "task.toggle",
  "<leader>mp": "music.toggle",
  "<leader>mn": "music.next",
  "<leader>mb": "music.prev",
  "<leader>uv": "vim.toggle",
  "<leader>un": "editor.numbers",
  "<leader>ub": "editor.banners",
  "<leader>ut": "theme.toggle",
};

/** Names shown for leader groups in the cheatsheet, like which-key's spec. */
export const LEADER_GROUPS: Record<string, string> = {
  "<leader>b": "Buffers",
  "<leader>o": "Oil (files)",
  "<leader>d": "Diary",
  "<leader>a": "App",
  "<leader>s": "Sidebar",
  "<leader>t": "Tasks",
  "<leader>m": "Music",
  "<leader>u": "Toggle",
};

/**
 * Keys that work everywhere when vim mode is on, even inside a note.
 * From the config: <C-k> dismisses Noice messages and <C-arrows> move between windows.
 */
export const DEFAULT_VIM_GLOBAL: KeyMap = {
  "<C-k>": "notify.dismiss",
  "<C-Left>": "pane.left",
  "<C-Right>": "pane.right",
  "<C-Up>": "pane.up",
  "<C-Down>": "pane.down",
};

/** Shortcuts used when vim mode is off: mostly Ctrl, since Super and Shift belong to the desktop and typing. */
export const DEFAULT_CTRL: KeyMap = {
  "<C-p>": "search.notes",
  "<C-S-p>": "cmdline.open",
  "<C-/>": "help.keys",
  "<C-s>": "file.save",
  "<C-w>": "tab.close",
  "<C-Tab>": "tab.next",
  "<C-S-Tab>": "tab.prev",
  "<C-PageDown>": "tab.next",
  "<C-PageUp>": "tab.prev",
  "<C-n>": "note.new",
  "<C-b>": "sidebar.toggle",
  "<C-Bslash>": "pane.vsplit",
  "<C-A-Bslash>": "pane.hsplit",
  "<C-A-Left>": "pane.left",
  "<C-A-Right>": "pane.right",
  "<C-A-Up>": "pane.up",
  "<C-A-Down>": "pane.down",
  "<C-d>": "diary.today",
  "<C-j>": "flash.jump",
  "<C-f>": "flash.search",
  "<C-,>": "view.settings",
  "<C-S-d>": "view.dashboard",
  "<C-S-t>": "view.tasks",
  "<C-S-m>": "view.music",
  "<C-S-h>": "view.hub",
  "<C-S-g>": "view.graph",
  "<C-k>": "notify.dismiss",
};

/** The defaults with your overrides applied; an override set to "" removes that key. */
export function mergeMaps(defaults: KeyMap, overrides: KeyMap = {}): KeyMap {
  const merged: KeyMap = { ...defaults, ...overrides };
  for (const [keys, action] of Object.entries(merged)) if (!action) delete merged[keys];
  return merged;
}

export interface Match {
  /** Action of a map that is exactly the typed keys. */
  exact?: string;
  /** Maps that start with the typed keys and need more. */
  longer: { keys: string[]; action: string }[];
}

/** What the keys typed so far could still become. */
export function matchSequence(map: KeyMap, typed: string[]): Match {
  const match: Match = { longer: [] };
  for (const [lhs, action] of Object.entries(map)) {
    const keys = parseSequence(lhs);
    if (!startsWith(keys, typed)) continue;
    if (keys.length === typed.length) match.exact = action;
    else match.longer.push({ keys, action });
  }
  return match;
}

function startsWith(keys: string[], prefix: string[]): boolean {
  return prefix.length <= keys.length && prefix.every((k, i) => keys[i] === k);
}

export interface CheatEntry {
  key: string;
  label: string;
  group: boolean;
}

/** The next keys to press after the typed ones, as which-key shows them. */
export function nextKeys(
  map: KeyMap,
  typed: string[],
  describe: (action: string) => string,
): CheatEntry[] {
  const entries = new Map<string, CheatEntry>();
  for (const { keys, action } of matchSequence(map, typed).longer) {
    const key = keys[typed.length];
    const isGroup = keys.length > typed.length + 1;
    const prefix = [...typed, key].join("");
    const label = isGroup ? (LEADER_GROUPS[prefix] ?? "more") : describe(action);
    const existing = entries.get(key);
    if (!existing || (isGroup && !existing.group)) entries.set(key, { key, label, group: isGroup });
  }
  return [...entries.values()].sort(byKey);
}

function byKey(a: CheatEntry, b: CheatEntry): number {
  if (a.group !== b.group) return a.group ? 1 : -1;
  return a.key.toLowerCase().localeCompare(b.key.toLowerCase()) || a.key.localeCompare(b.key);
}
