import type { HubAction } from "../tags";

/**
 * What a piece of furniture shows when you use it. Each piece has a few
 * panels (shown as tabs) and you choose which ones in its pop-up.
 */
export const PANELS = [
  "playing",
  "computer",
  "papers",
  "pictures",
  "tasks",
  "diary",
  "notes",
  "clock",
  "app",
] as const;
export type PanelId = (typeof PANELS)[number];

export const PANEL_LABELS: Record<PanelId, string> = {
  playing: "Now playing",
  computer: "Computer",
  papers: "Papers",
  pictures: "Pictures",
  tasks: "Tasks",
  diary: "Diary",
  notes: "Notes",
  clock: "Clock & weather",
  app: "Open in LifeHQ",
};

export type FurnitureAction = Exclude<HubAction, "seat">;
export type PanelChoice = Partial<Record<FurnitureAction, PanelId[]>>;

const DEFAULTS: Record<FurnitureAction, PanelId[]> = {
  music: ["playing"],
  diary: ["computer", "papers"],
  notes: ["notes"],
  tasks: ["tasks"],
  board: ["pictures"],
  dashboard: ["app", "clock"],
  calendar: ["clock", "app"],
  settings: ["app"],
};

/** The panels a piece of furniture shows: your choice, or its defaults. */
export function panelsFor(action: FurnitureAction, chosen: PanelChoice): PanelId[] {
  const mine = chosen[action];
  return mine && mine.length ? mine : DEFAULTS[action];
}

/** Which part of the app the "Open in LifeHQ" panel opens for each piece of furniture. */
export const APP_TARGET: Record<FurnitureAction, string> = {
  music: "music",
  diary: "diary",
  notes: "notes",
  tasks: "tasks",
  board: "dashboard",
  dashboard: "dashboard",
  calendar: "diary",
  settings: "settings",
};

/** Cleans saved choices: unknown furniture or panels are dropped. */
export function normalizePanels(raw: unknown): PanelChoice {
  if (!raw || typeof raw !== "object") return {};
  const out: PanelChoice = {};
  for (const [action, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!(action in DEFAULTS) || !Array.isArray(list)) continue;
    const panels = PANELS.filter((p) => list.includes(p));
    if (panels.length) out[action as FurnitureAction] = panels;
  }
  return out;
}
