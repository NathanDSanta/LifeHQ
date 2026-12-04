import { slotDef } from "./catalog";
import { themeById } from "./themes";
import { SLOTS, type RoomChoice } from "./types";

/** Fills a saved room choice with defaults, dropping anything unknown. */
export function normalizeRoom(saved: unknown): RoomChoice {
  const raw = (saved ?? {}) as Partial<RoomChoice>;
  const picks: RoomChoice["picks"] = {};
  for (const slot of SLOTS) {
    const id = raw.picks?.[slot];
    if (typeof id === "string" && slotDef(slot).variants.some((v) => v.id === id)) picks[slot] = id;
  }
  return { theme: themeById(String(raw.theme)).id, picks };
}
