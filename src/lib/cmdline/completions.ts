import { completeCommand, findSpec, parseEx, type ExSpec } from "./ex";
import { parentOf } from "../fs/path";
import { searchNotes, type SearchNote } from "./search";

/** One line in the menu under the cmdline. */
export interface Item {
  label: string;
  detail: string;
  /** For notes: the first lines of the note. */
  preview?: string;
  /** What the cmdline text becomes when this item is picked with <Tab>. */
  fill: string;
  /** Set for notes: Enter opens this path. */
  path?: string;
}

export const SET_OPTIONS = [
  "vim",
  "novim",
  "rnu",
  "nu",
  "nonu",
  "banners=all",
  "banners=daily",
  "nobanners",
  "theme=dark",
  "theme=light",
];

export interface Sources {
  commands: ExSpec[];
  notes: SearchNote[];
  actions: { id: string; desc: string }[];
}

/** The menu for what is typed: commands or their arguments after ":", notes otherwise. */
export function completions(kind: "ex" | "search", text: string, sources: Sources): Item[] {
  if (kind === "search") return noteItems(sources.notes, text, (p) => p);
  const { name, args } = parseEx(text);
  const typingName = !/\s/.test(text.trim()) && !text.endsWith(" ");
  if (typingName) {
    return completeCommand(sources.commands, name).map((c) => ({
      label: c.name,
      detail: c.desc,
      fill: `${c.name} `,
    }));
  }
  const spec = findSpec(sources.commands, name);
  const head = text.slice(0, text.length - args.length);
  if (spec?.complete === "note")
    return noteItems(sources.notes, args, (p) => head + p.replace(/\.md$/, ""));
  if (spec?.complete === "set")
    return SET_OPTIONS.filter((o) => o.startsWith(args)).map((o) => ({
      label: o,
      detail: "",
      fill: head + o,
    }));
  if (spec?.complete === "folder") {
    const typed = args.toLowerCase();
    return foldersOf(sources.notes)
      .filter((f) => f.toLowerCase().includes(typed))
      .slice(0, 12)
      .map((f) => ({ label: f, detail: "folder", fill: head + f }));
  }
  if (spec?.complete === "action") {
    const [lhs, typed = ""] = args.split(/\s+/);
    return sources.actions
      .filter((a) => a.id.startsWith(typed))
      .map((a) => ({ label: a.id, detail: a.desc, fill: `${head}${lhs} ${a.id}` }));
  }
  return [];
}

function noteItems(notes: SearchNote[], query: string, fill: (path: string) => string): Item[] {
  return searchNotes(notes, query).map((r) => ({
    label: r.title,
    detail: r.folder,
    preview: r.preview,
    fill: fill(r.path),
    path: r.path,
  }));
}

/** Every folder that holds a note, parents included, sorted. */
export function foldersOf(notes: SearchNote[]): string[] {
  const folders = new Set<string>();
  for (const note of notes) {
    for (let f = parentOf(note.path); f; f = parentOf(f)) folders.add(f);
  }
  return [...folders].sort();
}
