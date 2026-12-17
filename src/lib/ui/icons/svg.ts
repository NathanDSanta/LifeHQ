import { NOTE_ICONS } from "./catalog";
import { UI_ICONS } from "./uiIcons";

/** A Lucide icon as SVG markup, for places Svelte doesn't draw, such as map pins. */
export function iconSvg(name: string, size = 16): string {
  const node = NOTE_ICONS[name] ?? UI_ICONS[name] ?? NOTE_ICONS["file-text"];
  const inner = node
    .map(([tag, attrs]) => {
      const list = Object.entries(attrs)
        .map(([key, value]) => `${key}="${String(value).replace(/"/g, "&quot;")}"`)
        .join(" ");
      return `<${tag} ${list}/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
