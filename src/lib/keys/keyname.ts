/**
 * Keys written the way Neovim writes them: "a", "<Space>", "<C-k>", "<C-S-p>", "<leader>bn".
 * A "sequence" is a list of these tokens.
 */

const NAMED: Record<string, string> = {
  " ": "Space",
  Escape: "Esc",
  Enter: "CR",
  Backspace: "BS",
  Tab: "Tab",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  ArrowUp: "Up",
  ArrowDown: "Down",
  PageUp: "PageUp",
  PageDown: "PageDown",
  "\\": "Bslash",
  "<": "lt",
};

const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta", "AltGraph", "CapsLock"]);

export function isModifierOnly(event: Pick<KeyboardEvent, "key">): boolean {
  return MODIFIER_KEYS.has(event.key);
}

/** The token for a key press, e.g. "j", "J", "<C-k>", "<C-S-p>", "<Space>". */
export function keyToken(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">,
): string {
  const named = NAMED[event.key];
  const ctrl = event.ctrlKey || event.metaKey;
  if (!ctrl && !event.altKey) return named ? `<${named}>` : event.key;
  const mods = [ctrl && "C", event.altKey && "A", event.shiftKey && "S"].filter(Boolean).join("-");
  const base = named ?? event.key.toLowerCase();
  return `<${mods}-${base}>`;
}

/** Splits "<leader>bn" or "<C-w>h" into tokens: ["<leader>", "b", "n"]. */
export function parseSequence(keys: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < keys.length) {
    const close = keys[i] === "<" ? keys.indexOf(">", i) : -1;
    const token = close > i + 1 ? keys.slice(i, close + 1) : keys[i];
    tokens.push(normalizeToken(token));
    i += token.length;
  }
  return tokens;
}

/** Makes hand-written tokens match keyToken(): "<c-K>" → "<C-k>", "<space>" → "<Space>". */
export function normalizeToken(token: string): string {
  if (token.length === 1 || !token.startsWith("<")) return token;
  const inner = token.slice(1, -1);
  const lower = inner.toLowerCase();
  if (lower === "leader") return "<leader>";
  const parts = inner.split("-");
  const key = parts.pop()!;
  const mods = parts.map((m) => m.toUpperCase().replace("D", "C").replace("M", "A"));
  const order = ["C", "A", "S"].filter((m) => mods.includes(m));
  const name = namedKey(key) ?? (order.length ? key.toLowerCase() : key);
  return order.length ? `<${order.join("-")}-${name}>` : `<${name}>`;
}

function namedKey(key: string): string | undefined {
  const wanted = key.toLowerCase();
  return Object.values(NAMED).find((n) => n.toLowerCase() === wanted);
}

/** Readable label for the cheatsheet: "<C-S-p>" → "Ctrl+Shift+P". */
export function prettyKeys(keys: string, leader = "Space"): string {
  return parseSequence(keys)
    .map((t) => (t === "<leader>" ? leader : prettyToken(t)))
    .join(" ");
}

function prettyToken(token: string): string {
  if (!token.startsWith("<") || token.length === 1) return token;
  const parts = token.slice(1, -1).split("-");
  const key = parts.pop()!;
  const names: Record<string, string> = { C: "Ctrl", A: "Alt", S: "Shift" };
  const label = key.length === 1 ? key.toUpperCase() : key === "Bslash" ? "\\" : key;
  return [...parts.map((m) => names[m] ?? m), label].join("+");
}
