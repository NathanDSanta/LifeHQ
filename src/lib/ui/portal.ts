/** Draws an element on <body>: a note is a size container, which would trap fixed windows in it. */
export function portal(node: HTMLElement) {
  document.body.append(node);
  return { destroy: () => node.remove() };
}
