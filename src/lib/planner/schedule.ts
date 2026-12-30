import { minutesOfDay, type PlannerSettings, type TripRule } from "./settings";
import { DAYPARTS, type Item } from "./items";
import type { Place, TripMode } from "../places/places";

/**
 * The planner: it takes the fixed events of this week and the next (your timetable), adds
 * the time to get ready and travel around them, and fits your tasks, hobbies and projects
 * into what is left, by priority.
 *
 * - Things that must happen (not skippable) go first, highest priority first. If they
 *   don't fit normally, they are squeezed in: outside your usual day, in shorter blocks.
 * - Skippable things fill the rest, and are left out (and listed) when the week is full.
 * - The week stays steady: blocks planned earlier keep their time while it is still free,
 *   so planning again only moves what clashes.
 */

export interface Fixed {
  id: string;
  title: string;
  start: string;
  end: string;
  /** Calendar id and name, for trip kinds that match a calendar. */
  calendar: string;
  calendarName?: string;
  location?: string;
  allDay?: boolean;
  /** Marked "free" in Google: shown, but not planned around. */
  free?: boolean;
}

export type BlockKind = "task" | "hobby" | "project" | "ready" | "trip";

export interface Block {
  id: string;
  kind: BlockKind;
  title: string;
  start: string;
  end: string;
  /** The task, hobby or project it is for. */
  item?: string;
  path?: string;
  line?: number;
  /** Extra words for the calendar event. */
  note?: string;
  mode?: TripMode;
  /** Only fitted by bending your rules: outside your usual day, or shorter than usual. */
  squeezed?: boolean;
  /** You put it at this time yourself. */
  pinned?: boolean;
}

/**
 * What you decided on the week page: blocks you put somewhere yourself, and hobbies or
 * projects left out of one week (named by its Monday). The planner works around both.
 */
export interface Choices {
  pins: { item: string; start: string; end: string }[];
  skips: { item: string; week: string }[];
  /** Blocks of a hobby or project you deleted: that week asks for that much less. */
  cuts?: { item: string; start: string; end: string }[];
  /** Events of your calendar left out of the week here, until they end. */
  hidden?: { id: string; end: string }[];
}

export const NO_CHOICES: Choices = { pins: [], skips: [] };

export interface Unplaced {
  item: string;
  title: string;
  path: string;
  line?: number;
  priority: number;
  minutes: number;
  why: string;
}

export interface Plan {
  version: 1;
  made: string;
  from: string;
  to: string;
  blocks: Block[];
  unplaced: Unplaced[];
}

export interface PlanInput {
  now: Date;
  fixed: Fixed[];
  items: Item[];
  places: Place[];
  settings: PlannerSettings;
  previous?: Plan | null;
  choices?: Choices;
}

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const SHORTEST = 15;

interface Slot {
  s: number;
  e: number;
  /** Between two events away from home: good for tasks, not for hobbies. */
  away: boolean;
  /** Outside your usual day: only for squeezing in what must happen. */
  extra: boolean;
}

/** This week and the next: Monday 00:00 to the Monday two weeks later. */
export function planWindow(now: Date): { from: Date; to: Date } {
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7),
  );
  return { from: monday, to: addDays(monday, 14) };
}

export function makePlan(input: PlanInput): Plan {
  const { now, settings } = input;
  const { from, to } = planWindow(now);
  const nowMs = now.getTime();
  const earliest = ceil5(nowMs + 10 * MIN);
  const gap = settings.gap * MIN;

  // 1. The timetable, and the getting ready and travel around it.
  const fixed = input.fixed
    .filter((f) => !f.allDay)
    .map((f) => ({ ...f, s: Date.parse(f.start), e: Date.parse(f.end) }))
    .filter((f) => f.e > from.getTime() && f.s < to.getTime() && f.e > f.s)
    .sort((a, b) => a.s - b.s);
  const trips = tripBlocks(fixed, input.places, settings.trips);
  const items = new Map(input.items.map((i) => [i.id, i]));
  const { pins, skips, cuts = [] } = input.choices ?? NO_CHOICES;
  /** What a hobby or project still asks for in the week a moment is in. */
  const wanted = (item: Item, at: number) =>
    item.minutes -
    cuts
      .filter((c) => c.item === item.id && startOfWeek(Date.parse(c.start)) === startOfWeek(at))
      .reduce((sum, c) => sum + minutesBetween(c.start, c.end), 0);
  const pinned = pins.flatMap((pin, n) => {
    const item = items.get(pin.item);
    const s = Date.parse(pin.start);
    const e = Date.parse(pin.end);
    if (!item || !(e > s) || e <= from.getTime() || s >= to.getTime()) return [];
    return pinBlocks(item, `${item.id}~p${n + 1}`, s, e);
  });
  const busy = [
    ...pinned.map((b) => ({ s: Date.parse(b.start), e: Date.parse(b.end) })),
    ...fixed.map((f) => ({ s: f.s, e: f.e })),
    ...trips.blocks.map((b) => ({ s: Date.parse(b.start), e: Date.parse(b.end) })),
  ];

  // 2. What's free: your usual day minus all that, and a little more for squeezing.
  const slots = freeSlots(from, to, settings, busy, trips.away, earliest, gap);

  const blocks: Block[] = [...trips.blocks];
  const unplaced: Unplaced[] = [];
  const used = new Map<string, Block[]>();
  const record = (block: Block) => {
    blocks.push(block);
    if (block.item) used.set(block.item, [...(used.get(block.item) ?? []), block]);
  };

  pinned.forEach(record);
  const skipped = (item: string, at: number) =>
    skips.some((k) => k.item === item && Date.parse(`${k.week}T00:00`) === startOfWeek(at));

  // 3. What already happened stays: it counts towards this week's hobby time.
  const previous = (input.previous?.blocks ?? []).filter(
    (b) =>
      b.item &&
      items.has(b.item) &&
      // Pinned blocks come back from your choices; without the pin they go.
      !b.pinned &&
      Date.parse(b.end) > from.getTime(),
  );
  // A block that has started, or starts in the next minutes, stays put unless an event
  // now lands on it.
  const clashes = (b: Block) =>
    busy.some((x) => x.s < Date.parse(b.end) && Date.parse(b.start) < x.e);
  for (const block of previous) {
    if (Date.parse(block.start) < earliest && !clashes(block)) record(block);
  }
  const future = previous.filter(
    (b) => Date.parse(b.start) >= earliest && !skipped(b.item!, Date.parse(b.start)),
  );
  const keep = (mustHappen: boolean) => {
    for (const block of future) {
      const item = items.get(block.item!)!;
      if (item.skippable === mustHappen || block.kind === "trip") continue;
      const companions = future.filter((b) => b.kind === "trip" && b.id.startsWith(`${block.id}:`));
      const span = [block, ...companions];
      const s = Math.min(...span.map((b) => Date.parse(b.start)));
      const e = Math.max(...span.map((b) => Date.parse(b.end)));
      if (
        stillNeeded(item, block) &&
        fits(slots, s, e, item.kind === "task", block.squeezed === true)
      ) {
        take(slots, s, e, gap);
        span.forEach(record);
      }
    }
  };
  const stillNeeded = (item: Item, block: Block) =>
    remainingFor(item, block, used, wanted) >= minutesBetween(block.start, block.end);

  // 4. What must happen first, then the skippable things, each by priority.
  const order = (a: Item, b: Item) =>
    b.priority - a.priority ||
    (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
    a.title.localeCompare(b.title);
  const mustHappen = input.items.filter((i) => !i.skippable).sort(order);
  const skippable = input.items.filter((i) => i.skippable).sort(order);

  keep(true);
  for (const item of mustHappen) place(item, true);
  keep(false);
  for (const item of skippable) place(item, false);

  return {
    version: 1,
    made: now.toISOString(),
    from: from.toISOString(),
    to: to.toISOString(),
    blocks: blocks.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)),
    unplaced: unplaced.sort((a, b) => b.priority - a.priority || a.title.localeCompare(b.title)),
  };

  function tripTo(item: Item) {
    return input.places.find((p) => p.path === item.place)?.trip ?? null;
  }

  /** A block where you put it, with the trips to its place around it. */
  function pinBlocks(item: Item, id: string, s: number, e: number): Block[] {
    const { kind, title, path, line, note } = item;
    const block: Block = {
      id,
      kind,
      title,
      start: iso(s),
      end: iso(e),
      item: item.id,
      path,
      line,
      note,
      pinned: true,
    };
    const trip = tripTo(item);
    if (!trip) return [block];
    const pad = trip.minutes * MIN;
    const way = modeName(trip.mode);
    return [
      tripBlock(`${id}:there`, `${way} to ${placeName(item)}`, s - pad, s, trip.mode, item),
      block,
      tripBlock(`${id}:back`, `${way} home`, e, e + pad, trip.mode, item),
    ].map((b) => ({ ...b, pinned: true }));
  }

  function place(item: Item, squeeze: boolean) {
    const trip = tripTo(item);
    if (item.kind === "task") {
      const window = taskWindow(item, to, earliest, settings);
      const left = fill(item, window.strict, window.relaxed, squeeze, null);
      if (left >= SHORTEST) {
        unplaced.push(
          miss(
            item,
            left,
            item.due ? `No free time before it's due (${item.due})` : "No free time that day",
          ),
        );
      }
      return;
    }
    // Hobbies and projects: their weekly time, in each of the two weeks.
    for (let week = 0; week < 2; week++) {
      const ws = addDays(from, week * 7).getTime();
      const we = addDays(from, week * 7 + 7).getTime();
      if (we <= earliest || skipped(item.id, ws)) continue;
      const window = { s: Math.max(ws, earliest), e: we };
      const left = fill(item, window, window, squeeze, trip, { s: ws, e: we });
      if (left >= SHORTEST && week === 0) {
        unplaced.push(
          miss(item, left, squeeze ? "No free time left this week" : "Didn't fit this week"),
        );
      }
    }
  }

  /** Places blocks for an item until it has its time; returns the minutes still missing. */
  function fill(
    item: Item,
    strict: { s: number; e: number },
    relaxed: { s: number; e: number },
    squeeze: boolean,
    trip: { mode: TripMode; minutes: number } | null,
    week?: { s: number; e: number },
  ): number {
    let left = week
      ? wanted(item, week.s) - minutesIn(used.get(item.id) ?? [], week)
      : remainingFor(item, null, used, wanted);
    const pad = trip ? trip.minutes * MIN : 0;
    for (let tries = 0; left >= SHORTEST && tries < 40; tries++) {
      const length = left < item.session.min ? left : Math.min(left, item.session.max);
      const mine = (used.get(item.id) ?? []).map((b) => Date.parse(b.start));
      let spot = best(item, strict, length, Math.min(item.session.min, length), pad, mine, false);
      let squeezed = false;
      // Squeezing: first longer days before it's due, then the day it's due.
      if (!spot && squeeze)
        spot = best(item, strict, length, Math.min(SHORTEST, length), pad, mine, true);
      if (!spot && squeeze)
        spot = best(item, relaxed, length, Math.min(SHORTEST, length), pad, mine, true);
      if (spot && !spot.normal) squeezed = true;
      if (!spot) break;
      const id = nextId(item.id, used);
      const s = spot.s + pad;
      const e = s + spot.minutes * MIN;
      take(slots, spot.s, e + pad, gap);
      if (trip) {
        record(
          tripBlock(
            `${id}:there`,
            `${modeName(trip.mode)} to ${placeName(item)}`,
            spot.s,
            s,
            trip.mode,
            item,
          ),
        );
      }
      record({
        id,
        kind: item.kind,
        title: item.title,
        start: iso(s),
        end: iso(e),
        item: item.id,
        path: item.path,
        line: item.line,
        note: item.note,
        ...(squeezed ? { squeezed: true } : {}),
      });
      if (trip)
        record(tripBlock(`${id}:back`, `${modeName(trip.mode)} home`, e, e + pad, trip.mode, item));
      left -= spot.minutes;
    }
    return left;
  }

  function placeName(item: Item): string {
    return input.places.find((p) => p.path === item.place)?.name ?? item.title;
  }

  /** The best free spot for one block of an item, or null. */
  function best(
    item: Item,
    window: { s: number; e: number },
    length: number,
    shortest: number,
    pad: number,
    mine: number[],
    relaxed: boolean,
  ): { s: number; minutes: number; normal: boolean } | null {
    let winner: { s: number; minutes: number; normal: boolean; score: number } | null = null;
    const myDays = new Set(mine.map(dayKey));
    for (const slot of slots) {
      if (slot.extra && !relaxed) continue;
      if (slot.away && (item.kind !== "task" || pad)) continue;
      const s0 = ceil5(Math.max(slot.s, window.s));
      const e0 = Math.min(slot.e, window.e);
      const room = Math.floor((e0 - s0 - 2 * pad) / MIN);
      if (room < shortest) continue;
      const minutes = Math.min(length, room);
      const day = new Date(s0);
      const weekday = ((day.getDay() + 6) % 7) + 1;
      if (!relaxed && item.days.length && !item.days.includes(weekday)) continue;
      // One block a day of the same hobby, unless it must happen and nothing else is left.
      if (!relaxed && item.kind !== "task" && myDays.has(dayKey(s0))) continue;
      for (const start of starts(item, s0, e0 - 2 * pad - minutes * MIN, relaxed)) {
        const score = rate(item, start, minutes, length, mine, window.s) - (slot.extra ? 50 : 0);
        const normal = !relaxed || (!slot.extra && minutes >= item.session.min && start < window.e);
        if (!winner || score > winner.score) winner = { s: start, minutes, normal, score };
      }
    }
    return winner;
  }
}

/** Where a block may start inside a free stretch: its beginning, or where a preferred part of the day begins. */
function starts(item: Item, s: number, latest: number, relaxed: boolean): number[] {
  if (latest < s) return [];
  const result = [s];
  if (!relaxed) {
    const midnight = startOfDay(s);
    for (const part of item.when) {
      const at = ceil5(midnight + DAYPARTS[part][0] * MIN);
      if (at > s && at <= latest) result.push(at);
    }
  }
  return result;
}

/** Higher is better. Tasks: as soon as possible. Hobbies: in their part of the day, spread out. */
function rate(
  item: Item,
  start: number,
  minutes: number,
  wanted: number,
  mine: number[],
  from: number,
): number {
  const hours = (start - from) / (60 * MIN);
  // A task done in one go beats starting it now and finishing it hours later.
  if (item.kind === "task") return -hours + (minutes >= wanted ? 8 : 0);
  const minute = Math.round((start - startOfDay(start)) / MIN);
  let score = minutes / 30 - hours / 48;
  if (item.when.some((p) => minute >= DAYPARTS[p][0] && minute + minutes <= DAYPARTS[p][1]))
    score += 30;
  if (minute >= 21 * 60 + 30) score -= 5;
  if (mine.length) {
    const nearest = Math.min(...mine.map((t) => Math.abs(startOfDay(t) - startOfDay(start)) / DAY));
    score += Math.min(nearest, 3) * 4;
    // The same time of day as its other blocks makes a habit.
    if (mine.some((t) => Math.abs((t - startOfDay(t)) / MIN - minute) <= 30)) score += 3;
  }
  return score;
}

interface TripResult {
  blocks: Block[];
  away: { s: number; e: number }[];
}

/**
 * Getting ready and travelling around each event that needs it. Events close together at
 * the same kind of place share one trip there and one back: the time between them is
 * "away", fine for tasks but not for hobbies at home.
 */
export function tripBlocks(
  fixed: (Fixed & { s: number; e: number })[],
  places: Place[],
  rules: TripRule[],
): TripResult {
  const plans = fixed.map((event) => {
    const rule = ruleFor(event, rules);
    const place = placeFor(event, places);
    const trip =
      place?.trip ??
      (rule && rule.mode !== "none" && rule.minutes
        ? { mode: rule.mode, minutes: rule.minutes }
        : null);
    return {
      event,
      rule,
      trip,
      ready: rule?.ready ?? 0,
      back: rule?.back ?? true,
      key: place?.path ?? rule?.id ?? null,
      name: place?.name ?? rule?.name ?? event.title,
    };
  });
  const blocks: Block[] = [];
  const away: { s: number; e: number }[] = [];
  for (let i = 0; i < plans.length; i++) {
    const plan = plans[i];
    if (!plan.trip && !plan.ready) continue;
    const prev = plans
      .slice(0, i)
      .reverse()
      .find((p) => p.key === plan.key && (p.trip || p.ready));
    const next = plans.slice(i + 1).find((p) => p.key === plan.key && (p.trip || p.ready));
    const travel = (plan.trip?.minutes ?? 0) * MIN;
    const stayAfterPrev =
      prev && plan.event.s - prev.event.e < 2 * travel + plan.ready * MIN + 30 * MIN;
    const stayUntilNext =
      next && next.event.s - plan.event.e < 2 * travel + next.ready * MIN + 30 * MIN;
    if (stayAfterPrev) {
      if (plan.event.s > prev!.event.e) away.push({ s: prev!.event.e, e: plan.event.s });
    } else {
      const leave = plan.event.s - travel;
      if (plan.ready) {
        blocks.push({
          id: `ready:${plan.event.id}`,
          kind: "ready",
          title: `Get ready for ${plan.name}`,
          start: iso(leave - plan.ready * MIN),
          end: iso(leave),
        });
      }
      if (plan.trip) {
        blocks.push(
          tripBlock(
            `trip:${plan.event.id}:there`,
            `${modeName(plan.trip.mode)} to ${plan.name}`,
            leave,
            plan.event.s,
            plan.trip.mode,
          ),
        );
      }
    }
    if (plan.trip && plan.back && !stayUntilNext) {
      blocks.push(
        tripBlock(
          `trip:${plan.event.id}:back`,
          `${modeName(plan.trip.mode)} home`,
          plan.event.e,
          plan.event.e + travel,
          plan.trip.mode,
        ),
      );
    }
  }
  return { blocks, away };
}

function tripBlock(
  id: string,
  title: string,
  s: number,
  e: number,
  mode: TripMode,
  item?: Item,
): Block {
  return {
    id,
    kind: "trip",
    title,
    start: iso(s),
    end: iso(e),
    mode,
    ...(item ? { item: item.id } : {}),
  };
}

function ruleFor(event: Fixed, rules: TripRule[]): TripRule | undefined {
  const byCalendar = rules.find((r) =>
    r.calendars.some(
      (c) =>
        c === event.calendar ||
        (event.calendarName && c.toLowerCase() === event.calendarName.toLowerCase()),
    ),
  );
  if (byCalendar) return byCalendar;
  const text = `${event.title} ${event.location ?? ""}`.toLowerCase();
  return rules.find((r) => r.words.some((w) => hasWord(text, w)));
}

/** The place note an event is at: its location or title names the place or its street. */
function placeFor(event: Fixed, places: Place[]): Place | undefined {
  const where = (event.location ?? "").toLowerCase();
  const title = event.title.toLowerCase();
  return places.find((p) => {
    const name = p.name.toLowerCase();
    const street = p.address.split(",")[0].trim().toLowerCase();
    return (
      (name.length >= 3 && (where.includes(name) || hasWord(title, name))) ||
      (street.length >= 6 && where.includes(street))
    );
  });
}

function freeSlots(
  from: Date,
  to: Date,
  settings: PlannerSettings,
  busy: { s: number; e: number }[],
  away: { s: number; e: number }[],
  earliest: number,
  gap: number,
): Slot[] {
  const start = minutesOfDay(settings.dayStart);
  const end = minutesOfDay(settings.dayEnd);
  // Squeezing may use an hour more on each side, never before 06:00 or after midnight.
  const wideStart = Math.max(6 * 60, start - 60);
  const wideEnd = Math.min(24 * 60, end + 60);
  const slots: Slot[] = [];
  for (let d = new Date(from); d < to; d = addDays(d, 1)) {
    const midnight = d.getTime();
    const at = (minutes: number) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, minutes).getTime();
    const parts: Slot[] = [
      { s: at(wideStart), e: at(start), away: false, extra: true },
      { s: at(start), e: at(end), away: false, extra: false },
      { s: at(end), e: at(wideEnd), away: false, extra: true },
    ];
    for (const part of parts) {
      part.s = Math.max(part.s, earliest, midnight);
      if (part.e - part.s >= SHORTEST * MIN) slots.push(part);
    }
  }
  for (const b of busy) take(slots, b.s, b.e, gap);
  // Time between events away from home is free, but away.
  for (const a of away) {
    for (const slot of [...slots]) {
      if (a.e <= slot.s || a.s >= slot.e) continue;
      const index = slots.indexOf(slot);
      const pieces: Slot[] = [];
      if (a.s > slot.s) pieces.push({ ...slot, e: a.s });
      pieces.push({ ...slot, s: Math.max(slot.s, a.s), e: Math.min(slot.e, a.e), away: true });
      if (a.e < slot.e) pieces.push({ ...slot, s: a.e });
      slots.splice(index, 1, ...pieces);
    }
  }
  return slots;
}

/** Takes [s, e) and a gap on each side out of the free slots. */
function take(slots: Slot[], s: number, e: number, gap: number) {
  const cutS = s - gap;
  const cutE = e + gap;
  for (let i = slots.length - 1; i >= 0; i--) {
    const slot = slots[i];
    if (cutE <= slot.s || cutS >= slot.e) continue;
    const pieces: Slot[] = [];
    if (cutS - slot.s >= SHORTEST * MIN) pieces.push({ ...slot, e: cutS });
    if (slot.e - cutE >= SHORTEST * MIN) pieces.push({ ...slot, s: cutE });
    slots.splice(i, 1, ...pieces);
  }
}

/** Whether [s, e) is still free (in one slot that suits it). */
function fits(slots: Slot[], s: number, e: number, task: boolean, squeezed: boolean): boolean {
  return slots.some(
    (slot) => slot.s <= s && slot.e >= e && (task || !slot.away) && (squeezed || !slot.extra),
  );
}

function taskWindow(item: Item, to: Date, earliest: number, settings: PlannerSettings) {
  const dayEnd = minutesOfDay(settings.dayEnd);
  const day = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).getTime();
  };
  const end = to.getTime();
  if (item.on) {
    const s = Math.max(day(item.on), earliest);
    const e = day(item.on) + DAY;
    const until = item.due ? Math.max(e, day(item.due) + dayEnd * MIN) : end;
    return { strict: { s, e }, relaxed: { s, e: Math.min(until, end) } };
  }
  const due = day(item.due!);
  // Done before the day it's due if possible; on the day itself if that's all there is.
  if (due + DAY <= earliest)
    return { strict: { s: earliest, e: end }, relaxed: { s: earliest, e: end } };
  return {
    strict: { s: earliest, e: Math.min(Math.max(due, earliest), end) },
    relaxed: { s: earliest, e: Math.min(due + dayEnd * MIN, end) },
  };
}

function remainingFor(
  item: Item,
  without: Block | null,
  used: Map<string, Block[]>,
  wanted: (item: Item, at: number) => number,
): number {
  const blocks = (used.get(item.id) ?? []).filter((b) => b !== without && b.kind === item.kind);
  if (item.kind === "task")
    return item.minutes - blocks.reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0);
  const block = without ?? blocks.at(-1);
  if (!block) return item.minutes;
  const ws = startOfWeek(Date.parse(block.start));
  return wanted(item, ws) - minutesIn(blocks, { s: ws, e: ws + 7 * DAY });
}

function minutesIn(blocks: Block[], week: { s: number; e: number }): number {
  return blocks
    .filter(
      (b) => b.kind !== "trip" && Date.parse(b.start) >= week.s && Date.parse(b.start) < week.e,
    )
    .reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0);
}

function nextId(itemId: string, used: Map<string, Block[]>): string {
  const taken = new Set((used.get(itemId) ?? []).map((b) => b.id));
  for (let n = 1; ; n++) if (!taken.has(`${itemId}~${n}`)) return `${itemId}~${n}`;
}

function miss(item: Item, minutes: number, why: string): Unplaced {
  return {
    item: item.id,
    title: item.title,
    path: item.path,
    line: item.line,
    priority: item.priority,
    minutes,
    why,
  };
}

export function modeName(mode: TripMode): string {
  return { bus: "Bus", train: "Train", car: "Car", bike: "Bike", walk: "Walk" }[mode];
}

export function minutesBetween(start: string, end: string): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / MIN);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function startOfWeek(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
}

function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function ceil5(ms: number): number {
  return Math.ceil(ms / (5 * MIN)) * 5 * MIN;
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

/** "class" is in "Maths class" and "Classes", not in "classic". */
function hasWord(text: string, word: string): boolean {
  return new RegExp(`(^|[^\\p{L}])${escape(word)}(?:e?s)?([^\\p{L}]|$)`, "iu").test(text);
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
