/**
 * GitHub's HTML (READMEs, descriptions, release notes) made safe to show. Other people
 * write it, so nothing of it is used as it comes: this builds new elements, and only of
 * these kinds, with only these attributes.
 */
const TAGS = new Set(
  "a b blockquote br code dd del details div dl dt em h1 h2 h3 h4 h5 h6 hr i img input ins kbd li ol p picture pre q s samp small span strong sub summary sup table tbody td tfoot th thead tr tt u ul var".split(
    " ",
  ),
);
/** Dropped with everything in them; any other unknown element leaves its contents. */
const DROPPED = new Set(
  "script style template iframe object embed svg math form button textarea select noscript title head link meta base audio video".split(
    " ",
  ),
);
const ATTRIBUTES = new Set(
  "align alt colspan height open rowspan start title valign width".split(" "),
);

/** Where a README's own links and pictures lead. */
export interface Base {
  repo: string;
  branch: string;
}

export function safeHtml(html: string, base?: Base): DocumentFragment {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const out = document.createDocumentFragment();
  copy(parsed.body, out, base);
  return out;
}

function copy(from: Node, to: Node, base?: Base) {
  for (const node of from.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      to.appendChild(document.createTextNode(node.textContent ?? ""));
      continue;
    }
    if (!(node instanceof Element) || DROPPED.has(node.localName)) continue;
    const element = make(node, base);
    if (element) to.appendChild(element);
    copy(node, element ?? to, base);
  }
}

function make(node: Element, base?: Base): HTMLElement | null {
  const tag = node.localName;
  // GitHub puts an empty link in front of every heading, for its own page.
  if (!TAGS.has(tag) || node.classList.contains("anchor")) return null;
  const element = document.createElement(tag);
  for (const { name, value } of node.attributes)
    if (ATTRIBUTES.has(name)) element.setAttribute(name, value);
  if (element instanceof HTMLAnchorElement) {
    const href = address(node.getAttribute("href"), base, "blob");
    if (href) element.href = href;
  }
  if (element instanceof HTMLImageElement) {
    const src = address(node.getAttribute("src"), base, "raw");
    if (!src) return null;
    // Before the address, or it starts loading at once.
    element.setAttribute("loading", "lazy");
    element.src = src;
  }
  if (element instanceof HTMLInputElement) {
    // Only the boxes of a task list, to look at.
    if (node.getAttribute("type") !== "checkbox") return null;
    element.type = "checkbox";
    element.disabled = true;
    element.checked = node.hasAttribute("checked");
  }
  return element;
}

/** A full https address (or mailto:), or null for anything else. */
export function address(
  value: string | null,
  base: Base | undefined,
  kind: "blob" | "raw",
): string | null {
  if (!value || value.startsWith("#")) return null;
  const root =
    kind === "raw"
      ? `https://raw.githubusercontent.com/${base?.repo}/${base?.branch}/`
      : `https://github.com/${base?.repo}/blob/${base?.branch}/`;
  // "/docs/a.md" means the top of the repository, but "/owner/name/…" is GitHub's own.
  const own = base && value.startsWith(`/${base.repo}/`);
  const relative = base && !own ? value.replace(/^\/(?!\/)/, "") : value;
  try {
    const url = new URL(relative, base && !own ? root : "https://github.com/");
    return url.protocol === "https:" || (kind === "blob" && url.protocol === "mailto:")
      ? url.href
      : null;
  } catch {
    return null;
  }
}
