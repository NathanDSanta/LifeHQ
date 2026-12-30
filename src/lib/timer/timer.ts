/** A timer for something you're doing: how long, and when to take a break. Pure. */
export interface Rhythm {
  id: string;
  label: string;
  /** Minutes of work, then of rest; none: straight through. */
  work: number;
  rest: number;
}

export const RHYTHMS: Rhythm[] = [
  { id: "none", label: "No breaks", work: 0, rest: 0 },
  { id: "25", label: "25 and 5", work: 25, rest: 5 },
  { id: "50", label: "50 and 10", work: 50, rest: 10 },
];

/** What a timer is for: a block of the week, a task, or nothing in particular. */
export interface Subject {
  title: string;
  /** The planner's id for the task, hobby or project. */
  item?: string;
  path?: string;
  line?: number;
  kind?: string;
  /** The project's note, when it is part of one. */
  project?: string;
  /** How long it was planned for, in minutes. */
  goal?: number;
}

export interface Running extends Subject {
  started: string;
  /** Milliseconds before the last pause. */
  spent: number;
  /** When it was started or resumed last; null while paused. */
  since: number | null;
  rhythm: string;
  /** The app was still counting at this time: it may have been closed, or asleep, since. */
  seen: number;
}

/** Time spent on something, once finished. */
export interface Session extends Omit<Subject, "goal" | "line"> {
  start: string;
  end: string;
  minutes: number;
}

const MIN = 60_000;
/** Longer without a tick means the computer slept or the app was closed. */
export const GAP = 3 * MIN;

export function elapsed(run: Pick<Running, "spent" | "since">, now: number): number {
  return run.spent + (run.since === null ? 0 : Math.max(0, now - run.since));
}

export interface Phase {
  resting: boolean;
  /** Milliseconds left in it; null when working straight through. */
  left: number | null;
  /** Counts the changes, to notice one. */
  turn: number;
  /** Time worked so far, without the breaks. */
  worked: number;
}

export function phase(run: Pick<Running, "spent" | "since" | "rhythm">, now: number): Phase {
  const total = elapsed(run, now);
  const { work, rest } = RHYTHMS.find((r) => r.id === run.rhythm) ?? RHYTHMS[0];
  if (!work) return { resting: false, left: null, turn: 0, worked: total };
  const round = (work + rest) * MIN;
  const rounds = Math.floor(total / round);
  const into = total % round;
  const resting = into >= work * MIN;
  return {
    resting,
    left: (resting ? round : work * MIN) - into,
    turn: rounds * 2 + Number(resting),
    worked: rounds * work * MIN + Math.min(into, work * MIN),
  };
}

export function pause(run: Running, now: number): Running {
  return { ...run, spent: elapsed(run, now), since: null, seen: now };
}

/** Takes back the time nobody was counting, and says whether there was any. */
export function wake(run: Running, now: number): { run: Running; slept: boolean } {
  if (run.since === null || now - run.seen <= GAP) return { run, slept: false };
  return { run: pause(run, Math.max(run.seen, run.since)), slept: true };
}

/** "4:07" or "1:04:07". */
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
