import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, type DecorationSet } from "@codemirror/view";
import { blockStarts, findMatches, labelMatches, nextMatch, type FlashMatch } from "./flashLabels";

/**
 * Moving around a note without the mouse, after flash.nvim. Three ways in:
 *  jump: type a few letters, then the label of the match to land there.
 *  blocks: every heading, list item and paragraph gets a label straight away.
 *  search: Enter goes to the next match, Ctrl+S hides the labels.
 */
export type FlashMode = "jump" | "blocks" | "search";

const setFlash = StateEffect.define<FlashMatch[]>();

class LabelWidget extends WidgetType {
  constructor(readonly label: string) {
    super();
  }
  eq(other: LabelWidget) {
    return other.label === this.label;
  }
  toDOM() {
    const anchor = document.createElement("span");
    anchor.className = "cm-flash-anchor";
    const label = anchor.appendChild(document.createElement("span"));
    label.className = "cm-flash-label";
    label.textContent = this.label;
    return anchor;
  }
}

/** Highlights the matches and draws each label over the match. */
export const flashField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decos, tr) {
    for (const effect of tr.effects) if (effect.is(setFlash)) return toDecorations(effect.value);
    return tr.docChanged ? Decoration.none : decos;
  },
  provide: (field) => EditorView.decorations.from(field),
});

function toDecorations(matches: FlashMatch[]): DecorationSet {
  const ranges = [...matches]
    .sort((a, b) => a.from - b.from)
    .flatMap((m) => {
      const parts = [];
      if (m.to > m.from)
        parts.push(Decoration.mark({ class: "cm-flash-match" }).range(m.from, m.to));
      if (m.label)
        parts.push(Decoration.widget({ widget: new LabelWidget(m.label), side: -1 }).range(m.from));
      return parts;
    });
  return Decoration.set(ranges, true);
}

class Flash {
  mode = $state<FlashMode | null>(null);
  pattern = $state("");
  showLabels = $state(true);
  /** The last search, for F3 and Shift+F3. */
  lastPattern = "";
  private view: EditorView | null = null;
  private matches: FlashMatch[] = [];

  start(view: EditorView, mode: FlashMode) {
    this.view = view;
    this.mode = mode;
    this.pattern = "";
    this.showLabels = true;
    this.refresh();
  }

  /** Handles a key while flash is active. Returns false when flash is not active. */
  key(event: KeyboardEvent): boolean {
    if (!this.mode || !this.view) return false;
    const { key } = event;
    if (key === "Escape") this.stop();
    else if (key === "Enter") this.accept();
    else if (key === "Backspace") this.setPattern(this.pattern.slice(0, -1));
    else if (event.ctrlKey && key.toLowerCase() === "s") this.toggleLabels();
    else if (key.length === 1 && !event.ctrlKey && !event.metaKey) this.typed(key);
    return true;
  }

  private typed(char: string) {
    const target = this.showLabels ? this.matches.find((m) => m.label === char) : undefined;
    if (target && (this.pattern || this.mode === "blocks")) return this.jump(target.from);
    if (this.mode === "blocks") return this.stop();
    this.setPattern(this.pattern + char);
  }

  private setPattern(pattern: string) {
    this.pattern = pattern;
    this.refresh();
  }

  private toggleLabels() {
    this.showLabels = !this.showLabels;
    this.refresh();
  }

  private accept() {
    if (this.mode === "search" && this.pattern) {
      this.lastPattern = this.pattern;
      const view = this.view!;
      const pos = nextMatch(
        view.state.doc.toString(),
        this.pattern,
        view.state.selection.main.head,
      );
      if (pos !== null) return this.jump(pos);
    }
    const first = this.matches[0];
    if (first) this.jump(first.from);
    else this.stop();
  }

  private refresh() {
    const view = this.view!;
    const { from, to } = view.viewport;
    const text = view.state.sliceDoc(from, to);
    const cursor = view.state.selection.main.head;
    const raw =
      this.mode === "blocks" ? blockStarts(text, from) : findMatches(text, this.pattern, from);
    const labelled = labelMatches(text, raw, cursor, from);
    this.matches = labelled;
    const shown = this.showLabels ? labelled : raw.map((m) => ({ ...m, label: "" }));
    const marks = this.mode === "blocks" ? shown.map((m) => ({ ...m, to: m.from })) : shown;
    view.dispatch({ effects: setFlash.of(marks) });
  }

  private jump(pos: number) {
    const view = this.view!;
    if (this.mode === "search") this.lastPattern = this.pattern;
    this.stop();
    moveCursor(view, pos);
  }

  stop() {
    this.view?.dispatch({ effects: setFlash.of([]) });
    this.view?.focus();
    this.mode = null;
    this.view = null;
  }

  /** F3 and Shift+F3: the next or previous match of the last search. */
  repeat(view: EditorView, backwards: boolean) {
    if (!this.lastPattern) return;
    const doc = view.state.doc.toString();
    const pos = nextMatch(doc, this.lastPattern, view.state.selection.main.head, backwards);
    if (pos !== null) moveCursor(view, pos);
  }
}

/** Moves the cursor to the middle of the screen; with text selected, the selection grows to it. */
export function moveCursor(view: EditorView, pos: number) {
  const { anchor, empty } = view.state.selection.main;
  view.dispatch({
    selection: empty ? { anchor: pos } : { anchor, head: pos },
    effects: EditorView.scrollIntoView(pos, { y: "center" }),
  });
}

export const flash = new Flash();
