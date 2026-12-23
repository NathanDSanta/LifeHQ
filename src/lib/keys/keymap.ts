/** Maps a shortcut ("<C-k>") to an action id. An empty id takes a default away. */
export type KeyMap = Record<string, string>;

/** Mostly Ctrl: Super belongs to the desktop, and Shift to typing. */
export const DEFAULT_KEYS: KeyMap = {
  "<C-k>": "palette.open",
  "<C-S-n>": "quickadd.open",
  "<C-n>": "note.new",
  "<C-d>": "diary.today",
  "<C-t>": "diary.stamp",
  "<C-s>": "file.save",
  "<C-w>": "tab.close",
  "<C-Tab>": "tab.next",
  "<C-S-Tab>": "tab.prev",
  "<A-Left>": "nav.back",
  "<A-Right>": "nav.forward",
  "<C-1>": "view.dashboard",
  "<C-2>": "view.today",
  "<C-3>": "view.tasks",
  "<C-4>": "view.planner",
  "<C-5>": "view.map",
  "<C-6>": "view.projects",
  "<C-7>": "view.github",
  "<C-g>": "graph.local",
  "<C-,>": "view.settings",
  "<C-/>": "view.keys",
  "<C-Bslash>": "sidebar.toggle",
  "<C-A-Bslash>": "pane.vsplit",
  "<C-A-Left>": "pane.left",
  "<C-A-Right>": "pane.right",
  "<C-A-Up>": "pane.up",
  "<C-A-Down>": "pane.down",
  "<C-j>": "flash.jump",
  "<C-A-j>": "flash.blocks",
  "<C-f>": "flash.search",
  "<F3>": "flash.next",
  "<S-F3>": "flash.prev",
};

/** The defaults with your overrides applied; an override set to "" removes that key. */
export function mergeMaps(defaults: KeyMap, overrides: KeyMap = {}): KeyMap {
  const merged: KeyMap = { ...defaults, ...overrides };
  for (const [keys, action] of Object.entries(merged)) if (!action) delete merged[keys];
  return merged;
}

/** Your overrides once an action is on one shortcut (or on none). */
export function rebind(overrides: KeyMap, action: string, keys: string | null): KeyMap {
  const next = { ...overrides };
  for (const [k, a] of Object.entries(mergeMaps(DEFAULT_KEYS, next)))
    if (a === action) next[k] = "";
  if (keys) next[keys] = action;
  // An override that says what the default says is no override.
  for (const [k, a] of Object.entries(next)) if ((DEFAULT_KEYS[k] ?? "") === a) delete next[k];
  return next;
}
