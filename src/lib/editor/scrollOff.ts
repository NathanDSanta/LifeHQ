import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

/**
 * Vim's scrolloff: keeps a few lines visible above and below the cursor.
 * The note scrolls in the page around the editor, not in the editor itself, so this
 * scrolls that page. (CodeMirror's scrollMargins would also hide popups, like the
 * [[link]] suggestions, near the top and bottom of a note.)
 */
export function scrollOff(lines: number): Extension {
  return EditorView.updateListener.of((update) => {
    const { view } = update;
    if (!update.selectionSet || !view.hasFocus) return;
    view.requestMeasure({
      read: () => {
        const scroller = scrollParent(view.dom);
        const cursor = view.coordsAtPos(view.state.selection.main.head);
        return scroller && cursor
          ? { scroller, cursor, box: scroller.getBoundingClientRect() }
          : null;
      },
      write: (measured) => {
        if (!measured) return;
        const { scroller, cursor, box } = measured;
        const line = view.defaultLineHeight;
        const margin = Math.max(0, Math.min(lines * line, box.height / 2 - line));
        const above = cursor.top - (box.top + margin);
        const below = cursor.bottom - (box.bottom - margin);
        if (above < 0) scroller.scrollTop += above;
        else if (below > 0) scroller.scrollTop += below;
      },
    });
  });
}

/** The nearest element around the editor that scrolls. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      return node;
    }
  }
  return null;
}
