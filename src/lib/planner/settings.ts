import { TRIP_MODES, type TripMode } from "../places/places";

/**
 * How the planner fits things into your week. Saved with the other settings in the vault,
 * so every computer plans the same way.
 */
export interface PlannerSettings {
  /** Nothing is planned before this or after this ("08:00", "23:00"). */
  dayStart: string;
  dayEnd: string;
  /** Minutes left free between two blocks. */
  gap: number;
  /** How long a task takes when it doesn't say (⏱). */
  taskMinutes: number;
  /** What to do before and after events of each kind: get ready, travel, come back. */
  trips: TripRule[];
  /** Google calendars (ids) whose events are planned around. */
  calendars: string[];
}

/**
 * A kind of event, found by its calendar or by words in its title, and the time it takes
 * around it: "Uni: get ready 30 min, bus 45 min there and back".
 */
export interface TripRule {
  id: string;
  name: string;
  /** Calendar ids or names whose events are this kind. */
  calendars: string[];
  /** Words in an event's title (or place) that make it this kind. */
  words: string[];
  /** Minutes to get ready before leaving. */
  ready: number;
  mode: TripMode | "none";
  /** Minutes of travel each way. A place note's own "getting there" wins. */
  minutes: number;
  /** Plan the trip back home too. */
  back: boolean;
}

export const DEFAULT_PLANNER: PlannerSettings = {
  dayStart: "08:00",
  dayEnd: "23:00",
  gap: 10,
  taskMinutes: 60,
  trips: [
    {
      id: "uni",
      name: "Uni",
      calendars: [],
      words: ["uni", "class", "lecture", "lab", "classe", "clase"],
      ready: 30,
      mode: "bus",
      minutes: 45,
      back: true,
    },
    {
      id: "church",
      name: "Church",
      calendars: [],
      words: ["church", "mass", "missa", "misa"],
      ready: 20,
      mode: "car",
      minutes: 15,
      back: true,
    },
  ],
  calendars: [],
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Reads saved planner settings, keeping whatever is valid and defaulting the rest. */
export function normalizePlanner(saved: unknown): PlannerSettings {
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<PlannerSettings>;
  const number = (value: unknown, fallback: number, max: number) =>
    typeof value === "number" && value >= 0 && value <= max ? Math.round(value) : fallback;
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  const start = typeof s.dayStart === "string" && TIME.test(s.dayStart) ? s.dayStart : "08:00";
  let end = typeof s.dayEnd === "string" && TIME.test(s.dayEnd) ? s.dayEnd : "23:00";
  if (end <= start) end = "23:00";
  return {
    dayStart: start,
    dayEnd: end,
    gap: number(s.gap, DEFAULT_PLANNER.gap, 120),
    taskMinutes: number(s.taskMinutes, DEFAULT_PLANNER.taskMinutes, 600) || 60,
    trips: Array.isArray(s.trips)
      ? s.trips.map(normalizeRule).filter((r) => r.name)
      : DEFAULT_PLANNER.trips,
    calendars: strings(s.calendars),
  };

  function normalizeRule(rule: Partial<TripRule>, index: number): TripRule {
    const mode =
      rule.mode === "none" || TRIP_MODES.includes(rule.mode as TripMode) ? rule.mode! : "none";
    return {
      id: typeof rule.id === "string" && rule.id ? rule.id : `kind-${index + 1}`,
      name: typeof rule.name === "string" ? rule.name.trim() : "",
      calendars: strings(rule.calendars),
      words: strings(rule.words)
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean),
      ready: number(rule.ready, 0, 240),
      mode,
      minutes: number(rule.minutes, 0, 600),
      back: rule.back !== false,
    };
  }
}

/** "08:30" → 510 minutes after midnight. */
export function minutesOfDay(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
