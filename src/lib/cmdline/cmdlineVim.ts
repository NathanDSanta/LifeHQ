/** A one-line text with a cursor, for the cmdline's little normal mode. */
export interface LineState {
  text: string;
  cursor: number;
}

export interface LineResult extends LineState {
  /** True when the key goes back to insert mode (i, a, A, I, cc…). */
  insert: boolean;
}

const word = (ch: string | undefined) => ch !== undefined && /\w/.test(ch);

function wordForward(text: string, at: number): number {
  let i = at;
  while (i < text.length && word(text[i])) i++;
  while (i < text.length && !word(text[i])) i++;
  return Math.min(i, Math.max(text.length - 1, 0));
}

function wordBack(text: string, at: number): number {
  let i = Math.max(at - 1, 0);
  while (i > 0 && !word(text[i])) i--;
  while (i > 0 && word(text[i - 1])) i--;
  return i;
}

/** Applies one normal-mode key to the line; null when the key does nothing here. */
export function normalKey({ text, cursor }: LineState, key: string): LineResult | null {
  const last = Math.max(text.length - 1, 0);
  const at = (c: number, insert = false) => ({ text, cursor: c, insert });
  switch (key) {
    case "h":
      return at(Math.max(cursor - 1, 0));
    case "l":
      return at(Math.min(cursor + 1, last));
    case "0":
    case "^":
      return at(0);
    case "$":
      return at(last);
    case "w":
      return at(wordForward(text, cursor));
    case "b":
      return at(wordBack(text, cursor));
    case "i":
      return at(cursor, true);
    case "a":
      return at(Math.min(cursor + 1, text.length), true);
    case "I":
      return at(0, true);
    case "A":
      return at(text.length, true);
    case "x":
      return {
        text: text.slice(0, cursor) + text.slice(cursor + 1),
        cursor: Math.min(cursor, last - 1),
        insert: false,
      };
    case "D":
      return { text: text.slice(0, cursor), cursor: Math.max(cursor - 1, 0), insert: false };
    case "C":
      return { text: text.slice(0, cursor), cursor, insert: true };
    case "S":
      return { text: "", cursor: 0, insert: true };
    default:
      return null;
  }
}
