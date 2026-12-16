import { THEME_IDS, VARIANT_IDS } from "./ids";
import { SLOTS, type RoomChoice } from "./types";

/** Fills a saved room choice with defaults, dropping anything unknown. */
export function normalizeRoom(saved: unknown): RoomChoice {
  const raw = (saved ?? {}) as Partial<RoomChoice>;
  const picks: RoomChoice["picks"] = {};
  for (const slot of SLOTS) {
    const id = raw.picks?.[slot];
    if (typeof id === "string" && VARIANT_IDS[slot].includes(id)) picks[slot] = id;
  }
  const theme = (THEME_IDS as readonly string[]).includes(String(raw.theme))
    ? String(raw.theme)
    : THEME_IDS[0];
  return { theme, picks };
}
