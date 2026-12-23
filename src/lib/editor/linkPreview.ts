import { hoverTooltip } from "@codemirror/view";

export interface Preview {
  title: string;
  /** The note's grey line: "Birthday 14 May · @ana". */
  summary: string;
  text: string;
}

/** Rest the pointer on a [[link]] and a small card says what is behind it. */
export function linkPreview(read: (target: string) => Preview | null) {
  return hoverTooltip(
    (view, pos) => {
      const line = view.state.doc.lineAt(pos);
      for (const m of line.text.matchAll(/\[\[([^\]|#^]+)[^\]]*\]\]/g)) {
        const from = line.from + m.index;
        const end = from + m[0].length;
        if (pos < from || pos > end) continue;
        const preview = read(m[1].trim());
        if (!preview) return null;
        return { pos: from, end, above: false, create: () => ({ dom: card(preview) }) };
      }
      return null;
    },
    { hoverTime: 350, hideOnChange: true },
  );
}

function card({ title, summary, text }: Preview): HTMLElement {
  const dom = document.createElement("div");
  dom.className = "cm-link-card";
  for (const [tag, content] of [
    ["strong", title],
    ["span", summary],
    ["p", text],
  ]) {
    if (content) dom.appendChild(document.createElement(tag)).textContent = content;
  }
  return dom;
}
