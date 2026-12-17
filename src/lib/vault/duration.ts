/**
 * Durations as people write them in notes: "45m", "1h", "1h30", "1h 30m", "90 min", "2 h".
 * A bare number means minutes. Returns null when the text isn't a duration.
 */
export function parseDuration(text: string): number | null {
  const value = text.trim().toLowerCase().replace(",", ".");
  if (!value) return null;
  if (/^\d+(\.\d+)?$/.test(value)) return Math.round(Number(value));
  const match =
    /^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+)\s*(?:m|min|mins|minutes?)?)?$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const minutes = Math.round(Number(match[1] ?? 0) * 60) + Number(match[2] ?? 0);
  return minutes > 0 ? minutes : null;
}

/** 90 → "1h 30m", 45 → "45m", 120 → "2h". */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** "45m-1h30" or "1h" → the shortest and longest session; one value means both. */
export function parseRange(text: string): { min: number; max: number } | null {
  const parts = text.split(/\s*(?:-|–|to)\s*/);
  const values = parts.map(parseDuration);
  if (values.some((v) => v === null) || values.length > 2) return null;
  const [a, b = a] = values as number[];
  return { min: Math.min(a, b), max: Math.max(a, b) };
}
