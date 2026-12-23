import { syntaxTree } from "@codemirror/language";
import { PRIORITIES } from "../planner/items";
import { stateLabel } from "../projects/states";
import { dayLabel, isoDate } from "../vault/daily";
import { formatDuration, parseDuration } from "../vault/duration";
import { RangeSetBuilder, type EditorState, type Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

/**
 * Obsidian-style live preview: Markdown looks rendered, and the raw marks come back
 * only on the lines your cursor is on, so you can still edit them.
 */

/** Marks hidden away from the cursor line. */
const HIDDEN_MARKS = new Set(["EmphasisMark", "StrikethroughMark", "CodeMark", "LinkMark", "URL"]);

/** Classes kept on inline spans so they look rendered. */
const INLINE_CLASSES: Record<string, string> = {
  Emphasis: "cm-lp-em",
  StrongEmphasis: "cm-lp-strong",
  Strikethrough: "cm-lp-strike",
  InlineCode: "cm-lp-code",
  Link: "cm-lp-link",
};

const WIKILINK = /\[\[([^\]|#^]+)([#^][^\]|]*)?(?:\|([^\]]+))?\]\]/g;
const TAG = /(^|\s)(#[\p{L}\d_/-]+)/gu;

class BulletWidget extends WidgetType {
  toDOM() {
    const span = document.createElement("span");
    span.className = "cm-lp-bullet";
    span.textContent = "•";
    return span;
  }
}

class CheckboxWidget extends WidgetType {
  /** mark: the character in the box; other than " " and "x" it's a project state. */
  constructor(readonly mark: string) {
    super();
  }
  eq(other: CheckboxWidget) {
    return other.mark === this.mark;
  }
  toDOM() {
    if (this.mark === " " || this.mark === "x" || this.mark === "X") {
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = this.mark !== " ";
      box.className = "cm-lp-check";
      return box;
    }
    // In progress, verification, cancelled…: a box showing the state; clicking it ticks it.
    const box = document.createElement("span");
    box.className = "cm-lp-check cm-lp-state";
    box.dataset.mark = this.mark;
    box.title = stateLabel(this.mark);
    return box;
  }
  /** Keeps the box on the page when it is ticked, so the tick can draw itself. */
  updateDOM(dom: HTMLElement) {
    if (!(dom instanceof HTMLInputElement) || !/[ xX]/.test(this.mark)) return false;
    dom.checked = this.mark !== " ";
    return true;
  }
  ignoreEvent() {
    return false;
  }
}

/** A "## 21:40" line: the time stands in the margin, and the line itself is only a gap. */
class TimeWidget extends WidgetType {
  constructor(readonly time: string) {
    super();
  }
  eq(other: TimeWidget) {
    return other.time === this.time;
  }
  toDOM() {
    const span = document.createElement("span");
    span.className = "cm-lp-time";
    span.textContent = this.time;
    return span;
  }
}

/** A task's day, length or priority as small grey words instead of signs. */
class MetaWidget extends WidgetType {
  constructor(
    readonly text: string,
    readonly late = false,
  ) {
    super();
  }
  eq(other: MetaWidget) {
    return other.text === this.text && other.late === this.late;
  }
  toDOM() {
    const span = document.createElement("span");
    span.className = this.late ? "cm-lp-meta cm-lp-late" : "cm-lp-meta";
    span.textContent = this.text;
    return span;
  }
}

/** The signs in a task line, each with the words that stand for it. */
const SIGNS: [RegExp, (value: string, done: boolean) => MetaWidget][] = [
  [
    /\s*📅\s*(\d{4}-\d{2}-\d{2})/gu,
    (day, done) => new MetaWidget(dayLabel(day), !done && day < isoDate(new Date())),
  ],
  [/\s*⏳️?\s*(\d{4}-\d{2}-\d{2})/gu, (day) => new MetaWidget(`Do ${dayLabel(day).toLowerCase()}`)],
  [
    /\s*⏱️?\s*(\d+(?:[.,]\d+)?\s*h(?:\s*\d+\s*m?)?|\d+\s*m(?:in)?)/giu,
    (time) => new MetaWidget(formatDuration(parseDuration(time.replace(/\s+/g, "")) ?? 0)),
  ],
  [
    /\s*(🔺|⏫|🔼|🔽|⏬)/gu,
    (sign) => new MetaWidget(`${PRIORITIES.find((p) => p.sign === sign)?.label} priority`),
  ],
  [/\s*#(skippable)\b/gi, () => new MetaWidget("Skippable")],
];

class RuleWidget extends WidgetType {
  toDOM() {
    const hr = document.createElement("hr");
    hr.className = "cm-lp-hr";
    return hr;
  }
}

/** Lines that hold the cursor or a selection, where marks stay visible; none while you're elsewhere. */
function activeLines({ state, hasFocus }: EditorView): Set<number> {
  const lines = new Set<number>();
  if (!hasFocus) return lines;
  for (const range of state.selection.ranges) {
    const first = state.doc.lineAt(range.from).number;
    const last = state.doc.lineAt(range.to).number;
    for (let n = first; n <= last; n++) lines.add(n);
  }
  return lines;
}

function buildDecorations(view: EditorView): DecorationSet {
  const { state } = view;
  const active = activeLines(view);
  const isActive = (pos: number) => active.has(state.doc.lineAt(pos).number);
  const marks: Range<Decoration>[] = [];
  const lineClasses = new Map<number, string>();
  const addLine = (pos: number, cls: string) => {
    const line = state.doc.lineAt(pos);
    lineClasses.set(line.from, `${lineClasses.get(line.from) ?? ""} ${cls}`.trim());
  };

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter: (node) => {
        const name = node.name;
        const heading = /^ATXHeading(\d)$/.exec(name);
        const time = heading && /^## (\d{1,2}:\d{2})\s*$/.exec(state.sliceDoc(node.from, node.to));
        if (time && !isActive(node.from)) {
          addLine(node.from, "cm-lp-timeline");
          const widget = new TimeWidget(time[1]);
          marks.push(Decoration.replace({ widget }).range(node.from, node.to));
          return false;
        }
        if (heading) addLine(node.from, time ? "cm-lp-timing" : `cm-lp-h cm-lp-h${heading[1]}`);
        if (name === "HeaderMark" && !isActive(node.from)) {
          const end = Math.min(node.to + 1, state.doc.lineAt(node.from).to);
          if (end > node.from) marks.push(Decoration.replace({}).range(node.from, end));
        }
        if (INLINE_CLASSES[name]) {
          marks.push(Decoration.mark({ class: INLINE_CLASSES[name] }).range(node.from, node.to));
        }
        if (name === "FencedCode") {
          for (let pos = node.from; pos <= node.to;) {
            const line = state.doc.lineAt(pos);
            addLine(line.from, "cm-lp-codeblock");
            pos = line.to + 1;
          }
          return false;
        }
        if (HIDDEN_MARKS.has(name) && !isActive(node.from) && node.to > node.from) {
          marks.push(Decoration.replace({}).range(node.from, node.to));
        }
        if (name === "QuoteMark") {
          addLine(node.from, "cm-lp-quote");
          if (!isActive(node.from)) {
            const end = Math.min(node.to + 1, state.doc.lineAt(node.from).to);
            marks.push(Decoration.replace({}).range(node.from, end));
          }
        }
        if (name === "HorizontalRule" && !isActive(node.from)) {
          marks.push(Decoration.replace({ widget: new RuleWidget() }).range(node.from, node.to));
        }
        if (name === "ListMark") decorateListMark(state, node.from, node.to, isActive, marks);
        if (name === "TaskMarker") {
          const mark = state.sliceDoc(node.from + 1, node.from + 2);
          if (/x/i.test(mark)) addLine(node.from, "cm-lp-done");
          if (!isActive(node.from)) {
            const widget = new CheckboxWidget(mark);
            marks.push(Decoration.replace({ widget }).range(node.from, node.to));
            decorateSigns(state, node.to, /x/i.test(mark), marks);
          }
        }
      },
    });
    decorateWikilinks(view, from, to, isActive, marks);
  }

  for (const [pos, cls] of lineClasses) marks.push(Decoration.line({ class: cls }).range(pos));
  return sortedSet(marks);
}

function decorateSigns(
  state: EditorState,
  from: number,
  done: boolean,
  marks: Range<Decoration>[],
) {
  const text = state.sliceDoc(from, state.doc.lineAt(from).to);
  for (const [pattern, widget] of SIGNS)
    for (const m of text.matchAll(pattern)) {
      const start = from + m.index;
      marks.push(
        Decoration.replace({ widget: widget(m[1], done) }).range(start, start + m[0].length),
      );
    }
}

function decorateListMark(
  state: EditorState,
  from: number,
  to: number,
  isActive: (pos: number) => boolean,
  marks: Range<Decoration>[],
) {
  const mark = state.sliceDoc(from, to);
  if (!/^[-*+]$/.test(mark) || isActive(from)) return;
  const after = state.sliceDoc(to, to + 5);
  // A project state ("[/]", "[v]", "[-]"…): Markdown doesn't know it, so it's drawn here.
  const custom = /^ \[([^ xX\]])\]/.exec(after);
  if (custom) {
    const widget = new CheckboxWidget(custom[1]);
    marks.push(Decoration.replace({ widget }).range(from, to + 4));
    decorateSigns(state, to + 4, custom[1] === "-", marks);
    return;
  }
  if (/^ \[[ xX]\]/.test(after)) {
    marks.push(Decoration.replace({}).range(from, to + 1)); // the checkbox stands in for the dash
    return;
  }
  marks.push(Decoration.replace({ widget: new BulletWidget() }).range(from, to));
}

/** [[Target|Label]] shows as just "Label", styled as a link you can click. */
function decorateWikilinks(
  view: EditorView,
  from: number,
  to: number,
  isActive: (pos: number) => boolean,
  marks: Range<Decoration>[],
) {
  const text = view.state.sliceDoc(from, to);
  for (const m of text.matchAll(WIKILINK)) {
    const start = from + m.index!;
    const end = start + m[0].length;
    const target = m[1].trim();
    const labelStart = m[3] ? end - 2 - m[3].length : start + 2;
    const labelEnd = m[3] ? end - 2 : start + 2 + m[1].length;
    const attributes = { "data-target": target };
    marks.push(
      Decoration.mark({ class: "cm-lp-wikilink", attributes }).range(labelStart, labelEnd),
    );
    if (isActive(start)) continue;
    marks.push(Decoration.replace({}).range(start, labelStart));
    if (m[3] === undefined && m[2]) marks.push(Decoration.replace({}).range(labelEnd, end - 2));
    marks.push(Decoration.replace({}).range(end - 2, end));
  }
  for (const m of text.matchAll(TAG)) {
    const start = from + m.index! + m[1].length;
    marks.push(Decoration.mark({ class: "cm-lp-tag" }).range(start, start + m[2].length));
  }
}

/** Decorations must be added in document order; overlapping replacements are dropped. */
function sortedSet(ranges: Range<Decoration>[]): DecorationSet {
  // Same start: by side, then the longest first, so a [[link]] wins over Markdown's own [ ] marks.
  ranges.sort((a, b) => a.from - b.from || startSide(a) - startSide(b) || b.to - a.to);
  const builder = new RangeSetBuilder<Decoration>();
  let replacedTo = -1;
  for (const r of ranges) {
    const isReplace = r.value.point && r.to > r.from;
    if (isReplace && r.from < replacedTo) continue;
    builder.add(r.from, r.to, r.value);
    if (isReplace) replacedTo = r.to;
  }
  return builder.finish();
}

function startSide(r: Range<Decoration>): number {
  return r.value.startSide;
}

/** Clicking a checkbox ticks the task; clicking a [[link]] opens it. */
function clickHandlers(openLink: (target: string) => void) {
  return EditorView.domEventHandlers({
    mousedown(event, view) {
      const el = event.target as HTMLElement;
      if (el.classList.contains("cm-lp-check")) {
        toggleCheckbox(view, view.posAtDOM(el));
        event.preventDefault();
        return true;
      }
      const link = el.closest<HTMLElement>(".cm-lp-wikilink");
      const pos = view.posAtDOM(el);
      const onActiveLine = activeLines(view).has(view.state.doc.lineAt(pos).number);
      if (link?.dataset.target && (!onActiveLine || event.ctrlKey || event.metaKey)) {
        openLink(link.dataset.target);
        event.preventDefault();
        return true;
      }
      return false;
    },
  });
}

/** Ticks or unticks the task on the line holding pos (a task in another state gets ticked). */
export function toggleCheckbox(view: EditorView, pos: number): boolean {
  const line = view.state.doc.lineAt(pos);
  const m = /^(\s*[-*+] \[)([^\]])\]/.exec(line.text);
  if (!m) return false;
  const at = line.from + m[1].length;
  view.dispatch({ changes: { from: at, to: at + 1, insert: "xX-".includes(m[2]) ? " " : "x" } });
  return true;
}

export function livePreview(openLink: (target: string) => void) {
  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = buildDecorations(view);
      }
      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          update.selectionSet ||
          update.focusChanged
        ) {
          this.decorations = buildDecorations(update.view);
        }
      }
    },
    { decorations: (v) => v.decorations },
  );
  return [plugin, clickHandlers(openLink)];
}
