/** What is open on top of the app (popovers, sheets), newest last: Esc closes the top one. */
const open: (() => void)[] = [];

/** Registers an open layer; call what it returns when it closes. */
export function addLayer(close: () => void): () => void {
  open.push(close);
  return () => {
    const at = open.lastIndexOf(close);
    if (at !== -1) open.splice(at, 1);
  };
}

export function closeTopLayer(): boolean {
  // Off the list at once: its closing animation must not hold the shortcuts back.
  const top = open.pop();
  top?.();
  return !!top;
}

export function hasLayers(): boolean {
  return open.length > 0;
}
