import {
  acceptCompletion,
  autocompletion,
  closeCompletion,
  moveCompletionSelection,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { Prec, type Extension } from "@codemirror/state";
import { EditorView, keymap, tooltips } from "@codemirror/view";
import { suggestHeadings, suggestTargets, type LinkSources, type LinkTarget } from "./linkTargets";

/**
 * Typing [[ (or ![[ for an embed) lists what you can link to, so you never have to
 * guess a note's exact name. [[Note# lists that note's headings.
 * Keys: arrows to move, Enter or Tab to pick, Esc to close.
 */
export function linkCompletion(
  sources: () => LinkSources,
  resolve: (target: string) => string | null,
): Extension {
  const complete = (ctx: CompletionContext): CompletionResult | null => {
    const before = ctx.matchBefore(/!?\[\[[^[\]|\n]*$/);
    if (!before) return null;
    const start = before.text.indexOf("[[") + 2;
    const typed = before.text.slice(start);
    const from = before.from + start;
    const hash = typed.indexOf("#");
    let targets: LinkTarget[];
    if (hash === -1) targets = suggestTargets(sources(), typed);
    else {
      const note = typed.slice(0, hash);
      const path = resolve(note);
      const content = sources().notes.find((n) => n.path === path)?.content ?? "";
      targets = suggestHeadings(content, note, typed.slice(hash + 1));
    }
    return {
      from,
      options: targets.map(toCompletion),
      filter: false, // already ranked by suggestTargets
    };
  };

  return [
    Prec.highest(
      keymap.of([
        { key: "ArrowDown", run: moveCompletionSelection(true) },
        { key: "ArrowUp", run: moveCompletionSelection(false) },
        { key: "PageDown", run: moveCompletionSelection(true, "page") },
        { key: "PageUp", run: moveCompletionSelection(false, "page") },
        { key: "Enter", run: acceptCompletion },
        { key: "Tab", run: acceptCompletion },
        { key: "Escape", run: closeCompletion },
      ]),
    ),
    autocompletion({
      override: [complete],
      icons: false,
      maxRenderedOptions: 40,
      defaultKeymap: false,
    }),
    // The note page is a size container, which traps fixed popups; draw them on <body>.
    tooltips({ parent: document.body }),
    completionTheme,
  ];
}

function toCompletion(target: LinkTarget): Completion {
  return {
    label: target.label,
    detail: target.kind === "new" ? "new note" : target.detail,
    type: target.kind,
    apply: (view, _completion, from, to) => insertLink(view, target.insert, from, to),
  };
}

/** Puts the name in and closes the brackets (unless they are already there), cursor after. */
function insertLink(view: EditorView, text: string, from: number, to: number) {
  const closed = view.state.sliceDoc(to, to + 2) === "]]";
  view.dispatch({
    changes: { from, to, insert: closed ? text : `${text}]]` },
    selection: { anchor: from + text.length + 2 },
  });
}

/** The popup in the app's colours. */
const completionTheme = EditorView.theme({
  ".cm-tooltip.cm-tooltip-autocomplete": {
    background: "var(--panel)",
    border: "0",
    borderRadius: "12px",
    boxShadow: "var(--shadow)",
    padding: "6px",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": {
    maxHeight: "272px",
    minWidth: "280px",
    fontFamily: "var(--font)",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": {
    display: "flex",
    gap: "12px",
    padding: "6px 10px",
    borderRadius: "7px",
    lineHeight: "20px",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": {
    background: "var(--panel-2)",
    color: "var(--text)",
  },
  ".cm-completionLabel": { flex: "1" },
  ".cm-completionDetail": {
    color: "var(--muted)",
    fontStyle: "normal",
    fontSize: "13px",
    marginLeft: "0",
  },
  ".cm-completionMatchedText": { textDecoration: "none", color: "var(--accent)" },
});
