import type { EditorView } from "@codemirror/view";
import { invoke } from "@tauri-apps/api/core";
import { cmdline } from "../cmdline/cmdline.svelte";
import { notify } from "../cmdline/notify.svelte";
import { isTauri } from "../fs/tauriStore";
import type { MenuEntry } from "../ui/menu.svelte";
import { toggleCheckbox } from "./livePreview";

const WIKILINK = /\[\[([^\]|#^]+)([#^][^\]|]*)?(?:\|([^\]]+))?\]\]/g;
const MD_LINK = /\[[^\]]*\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s)>\]]+)/g;
const TASK = /^\s*[-*+] \[([ xX])\]/;

/** What sits at a spot in the note: a [[link]], a web link, a task, or plain text. */
export interface Spot {
  wikilink?: string;
  url?: string;
  task?: { done: boolean };
  selection: string;
}

export function spotAt(view: EditorView, pos: number): Spot {
  const line = view.state.doc.lineAt(pos);
  const at = pos - line.from;
  const inside = (m: RegExpMatchArray) => m.index! <= at && at <= m.index! + m[0].length;
  const wiki = [...line.text.matchAll(WIKILINK)].find(inside);
  const web = [...line.text.matchAll(MD_LINK)].find(inside);
  const task = TASK.exec(line.text);
  const { from, to } = view.state.selection.main;
  return {
    wikilink: wiki?.[1].trim(),
    url: web ? (web[1] ?? web[2]) : undefined,
    task: task ? { done: task[1] !== " " } : undefined,
    selection: view.state.sliceDoc(from, to),
  };
}

export interface LinkOpeners {
  open: (target: string) => void;
  openRight: (target: string) => void;
  exists: (target: string) => boolean;
}

/** The menu for a right-click in a note: only what acts on the text under the pointer. */
export function editorMenu(view: EditorView, pos: number, links: LinkOpeners): MenuEntry[] {
  const spot = spotAt(view, pos);
  const entries: MenuEntry[] = [];
  if (spot.wikilink) {
    const target = spot.wikilink;
    if (links.exists(target)) {
      entries.push(
        { label: `Open "${target}"`, icon: "file-text", run: () => links.open(target) },
        { label: "Open to the right", icon: "panel-right", run: () => links.openRight(target) },
      );
    } else {
      entries.push({
        label: `Create "${target}"`,
        icon: "file-plus",
        run: () => links.open(target),
      });
    }
    entries.push("-");
  }
  if (spot.url) {
    const url = spot.url;
    entries.push(
      { label: "Open web link", icon: "external-link", run: () => openWeb(url) },
      { label: "Copy web link", icon: "link", run: () => copy(url) },
      "-",
    );
  }
  if (spot.task) {
    entries.push(
      {
        label: spot.task.done ? "Mark as not done" : "Mark as done",
        icon: "square-check",
        run: () => toggleCheckbox(view, pos),
      },
      "-",
    );
  }
  if (spot.selection) {
    const text = spot.selection;
    entries.push(
      { label: "Cut", icon: "scissors", run: () => cut(view) },
      { label: "Copy", icon: "copy", run: () => copy(text) },
    );
  }
  entries.push({ label: "Paste", icon: "clipboard-paste", run: () => paste(view) });
  if (spot.selection && !spot.selection.includes("\n")) {
    const text = spot.selection.trim();
    entries.push(
      "-",
      { label: "Make it a link", icon: "link", hint: "[[ ]]", run: () => wrapLink(view) },
      { label: "Find in the vault", icon: "search", run: () => cmdline.openSearch(text) },
    );
  }
  return entries;
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
  notify.show("Copied");
}

async function cut(view: EditorView) {
  const { from, to } = view.state.selection.main;
  await navigator.clipboard.writeText(view.state.sliceDoc(from, to));
  view.dispatch({ changes: { from, to, insert: "" } });
  view.focus();
}

async function paste(view: EditorView) {
  const text = await navigator.clipboard.readText();
  const { from, to } = view.state.selection.main;
  view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } });
  view.focus();
}

/** Turns the selected words into a [[link]] to the note with that name. */
function wrapLink(view: EditorView) {
  const { from, to } = view.state.selection.main;
  const text = view.state.sliceDoc(from, to).trim();
  view.dispatch({
    changes: { from, to, insert: `[[${text}]]` },
    selection: { anchor: from + text.length + 4 },
  });
  view.focus();
}

function openWeb(url: string) {
  // The opener plugin's own command; its default permission allows http(s) links.
  if (isTauri()) void invoke("plugin:opener|open_url", { url });
  else window.open(url, "_blank", "noopener");
}
