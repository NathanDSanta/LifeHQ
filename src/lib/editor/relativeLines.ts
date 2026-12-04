import { GutterMarker, gutter, type EditorView } from "@codemirror/view";
import type { BlockInfo } from "@codemirror/view";

/** set relativenumber + number: the cursor line shows its number, the rest their distance. */
class NumberMarker extends GutterMarker {
  constructor(readonly text: string) {
    super();
  }
  eq(other: NumberMarker) {
    return other.text === this.text;
  }
  toDOM() {
    return document.createTextNode(this.text);
  }
}

function marker(view: EditorView, line: BlockInfo): GutterMarker {
  const current = view.state.doc.lineAt(view.state.selection.main.head).number;
  const number = view.state.doc.lineAt(line.from).number;
  return new NumberMarker(String(number === current ? number : Math.abs(number - current)));
}

export function relativeLines() {
  return gutter({
    class: "cm-lineNumbers",
    lineMarker: marker,
    lineMarkerChange: (update) => update.selectionSet || update.docChanged,
    initialSpacer: () => new NumberMarker("000"),
  });
}
