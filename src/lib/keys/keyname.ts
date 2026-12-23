/** Shortcuts written as short tokens: "<C-k>", "<C-S-p>", "<A-Left>", "<F3>". */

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
  // Shift alone only counts for keys that type nothing: Shift+F3, but not Shift+a.
  if (!ctrl && !event.altKey && event.key.length === 1) return named ? `<${named}>` : event.key;
  const mods = [ctrl && "C", event.altKey && "A", event.shiftKey && "S"].filter(Boolean);
  const base = named ?? (event.key.length === 1 ? event.key.toLowerCase() : event.key);
  return `<${[...mods, base].join("-")}>`;
}

/** Readable label: "<C-S-p>" → "Ctrl+Shift+P". */
export function prettyKeys(token: string): string {
  if (!token.startsWith("<") || token.length === 1) return token;
  // "<C-->" is Ctrl and the minus key.
  const parts = token.slice(1, -1).split(/-(?!$)/);
  const key = parts.pop()!;
  const names: Record<string, string> = {
    C: "Ctrl",
    A: "Alt",
    S: "Shift",
    Bslash: "\\",
    CR: "Enter",
    BS: "Backspace",
  };
  const label = names[key.length > 1 ? key : ""] ?? (key.length === 1 ? key.toUpperCase() : key);
  return [...parts.map((m) => names[m] ?? m), label].join("+");
}
