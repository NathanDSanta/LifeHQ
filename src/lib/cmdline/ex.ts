/** A typed ":" command, split the way Vim reads it: name, "!" and the rest. */
export interface ExInput {
  name: string;
  bang: boolean;
  args: string;
}

export function parseEx(input: string): ExInput {
  const text = input.replace(/^:+/, "").trim();
  const match = /^([A-Za-z]+)(!?)\s*(.*)$/.exec(text);
  if (!match) return { name: text, bang: false, args: "" };
  return { name: match[1], bang: match[2] === "!", args: match[3].trim() };
}

export interface ExSpec {
  /** Full name, e.g. "vsplit". */
  name: string;
  /** Shortest accepted abbreviation, e.g. "vs" (as in Vim's vs[plit]). */
  short?: string;
  desc: string;
  /** What the argument completes to. */
  complete?: "note" | "action" | "set" | "folder";
}

/** Finds the command a typed name means: exact, or an abbreviation at least as long as its short form. */
export function findSpec<T extends ExSpec>(specs: T[], name: string): T | undefined {
  return (
    specs.find((s) => s.name === name) ??
    specs.find((s) => s.short && name.startsWith(s.short) && s.name.startsWith(name))
  );
}

/** Commands whose name starts with what you typed, for the completion menu. */
export function completeCommand<T extends ExSpec>(specs: T[], typed: string): T[] {
  const lower = typed.toLowerCase();
  return specs.filter((s) => s.name.toLowerCase().startsWith(lower));
}
