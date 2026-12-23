import { app } from "../app/state.svelte";
import { oklchToRgb, childRange, hueOf, paletteRange } from "../sidebar/folderColors";
import type { GraphNode } from "./graph";

/** The graph page's own state: which note a local graph is built around. */
class GraphState {
  /** Null: the whole vault. */
  focus = $state<string | null>(null);
  /** The vault's top-level folders, in sidebar order, for the colours. */
  folders = $state<string[]>([]);

  async loadFolders() {
    const entries = (await app.vault?.list("")) ?? [];
    this.folders = entries.filter((e) => e.isDir).map((e) => e.name);
  }
}

export const graphState = new GraphState();

export function graphPalette() {
  return app.settings.folderColors === "off" ? "ocean" : app.settings.folderColors;
}

/**
 * Node colours that match the sidebar: each top-level folder's colour from the
 * gradient, and the muted colour for notes at the top of the vault.
 */
export function nodeColors(element: Element): (node: GraphNode) => string {
  const css = getComputedStyle(element);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const l = Number(v("--folder-l")) || 0.75;
  const c = Number(v("--folder-c")) || 0.12;
  // Plain folders in the sidebar still need telling apart here.
  const palette = graphPalette();
  const range = paletteRange(palette);
  const folders = graphState.folders;
  const cache = new Map<string, string>();
  return (node) => {
    if (!node.group) return v("--muted");
    if (!range || palette === "accent") return v("--accent");
    let color = cache.get(node.group);
    if (!color) {
      const index = Math.max(folders.indexOf(node.group), 0);
      color = oklchToRgb(l, c, hueOf(childRange(range, index, Math.max(folders.length, 1))));
      cache.set(node.group, color);
    }
    return color;
  };
}
