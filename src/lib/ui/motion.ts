/** The curve in styles.css (--ease), for Svelte transitions. */
export const ease = (t: number) => 1 - (1 - t) ** 4;

/** Grows from where it was opened and fades in; the reverse, faster, on the way out. */
export function grow(_node: Element, { duration = 180 }: { duration?: number } = {}) {
  return {
    duration,
    easing: ease,
    css: (t: number) => `opacity:${t};transform:scale(${0.94 + 0.06 * t})`,
  };
}

/** Rises a few pixels into place. */
export function rise(_node: Element, { duration = 260, y = 10, delay = 0 } = {}) {
  return {
    duration,
    delay,
    easing: ease,
    css: (t: number) => `opacity:${t};transform:translateY(${(1 - t) * y}px)`,
  };
}
