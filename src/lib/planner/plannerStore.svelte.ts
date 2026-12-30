import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { findPlaces } from "../places/places";
import { google, type CalendarInfo, type GoogleStatus, type Pushed, type Wanted } from "./google";
import { readItems } from "./items";
import {
  makePlan,
  NO_CHOICES,
  planWindow,
  type Block,
  type Choices,
  type Fixed,
  type Plan,
} from "./schedule";
import { isoDate } from "../vault/daily";

/**
 * Keeps the plan up to date: on start, a few seconds after your notes change, when the
 * planner settings change, and every 15 minutes (for new events in Google Calendar). The
 * plan is kept per computer in .lifehq/plan.json (not synced: each computer plans for
 * itself), and the computer that writes to Google puts it in the LifeHQ calendar.
 */
export const PLAN_PATH = ".lifehq/plan.json";
/** What you decided yourself on the week page. Synced, so every computer respects it. */
const CHOICES_PATH = ".lifehq/plan-choices.json";

/** Google's event colours: tasks blueberry, hobbies basil, projects banana, trips graphite. */
const COLORS: Record<Block["kind"], string> = {
  task: "9",
  hobby: "10",
  project: "5",
  trip: "8",
  ready: "8",
};
const KIND: Record<Block["kind"], string> = {
  task: "Task",
  hobby: "Hobby",
  project: "Project",
  trip: "Trip",
  ready: "Getting ready",
};

class Planner {
  plan = $state<Plan | null>(null);
  choices = $state<Choices>(NO_CHOICES);
  fixed = $state<Fixed[]>([]);
  google = $state<GoogleStatus | null>(null);
  calendars = $state<CalendarInfo[]>([]);
  busy = $state(false);
  error = $state("");
  pushed = $state<{ at: string; result: Pushed } | null>(null);
  /** Events of the part of the calendar being looked at, which may be any year. */
  private seen = $state.raw<Fixed[]>([]);
  private looks = new Map<string, { at: number; events: Fixed[] }>();
  private looking = "";
  private timer: ReturnType<typeof setTimeout> | undefined;
  private again = false;
  private started = false;

  /** Loads the last plan and plans again; then keeps planning. */
  async start() {
    if (this.started) return;
    this.started = true;
    try {
      const text = await app.fileStore?.read(PLAN_PATH);
      this.plan = text ? (JSON.parse(text) as Plan) : null;
    } catch {
      this.plan = null;
    }
    this.choices = await this.readChoices();
    await this.refreshGoogle();
    await this.run();
    setInterval(() => void this.run(), 15 * 60_000);
  }

  /** Something changed (a note, a setting): plan again shortly, once. */
  soon() {
    if (!this.started) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(), 3000);
  }

  private async readChoices(): Promise<Choices> {
    try {
      const saved = JSON.parse((await app.fileStore?.read(CHOICES_PATH)) ?? "null");
      return Array.isArray(saved?.pins) && Array.isArray(saved?.skips) ? saved : NO_CHOICES;
    } catch {
      return NO_CHOICES;
    }
  }

  /** Puts a block at a time of your own. `from` is where it was, if it was planned already. */
  async pin(item: string, start: Date, end: Date, from?: Block) {
    await this.choose(
      (c) => ({
        ...c,
        pins: [
          ...c.pins.filter((p) => !(from?.pinned && p.item === item && p.start === from.start)),
          { item, start: start.toISOString(), end: end.toISOString() },
        ],
      }),
      from,
    );
  }

  /** Lets the planner move a block again. */
  async unpin(block: Block) {
    await this.choose((c) => ({
      ...c,
      pins: c.pins.filter((p) => !(p.item === block.item && p.start === block.start)),
    }));
  }

  /** Takes one block of a hobby or project off the week, without planning it elsewhere. */
  async remove(block: Block) {
    const same = (x: { item: string; start: string }) =>
      x.item === block.item && x.start === block.start;
    await this.choose(
      (c) => ({
        ...c,
        pins: c.pins.filter((p) => !same(p)),
        cuts: [...(c.cuts ?? []), { item: block.item!, start: block.start, end: block.end }],
      }),
      block,
    );
  }

  /** Puts a removed block back where it was. */
  async putBack(block: Block) {
    await this.choose((c) => ({
      ...c,
      cuts: (c.cuts ?? []).filter((x) => !(x.item === block.item && x.start === block.start)),
    }));
    await this.pin(block.item!, new Date(block.start), new Date(block.end));
  }

  /** Leaves an event of your calendar out of the week, or shows it again. */
  async hide(event: Fixed, on = true) {
    await this.choose((c) => ({
      ...c,
      hidden: [
        ...(c.hidden ?? []).filter((h) => h.id !== event.id),
        ...(on ? [{ id: event.id, end: event.end }] : []),
      ],
    }));
  }

  /** Leaves a hobby or project out of one week, or puts it back in. */
  async skip(item: string, monday: Date, on = true) {
    const week = isoDate(monday);
    const inWeek = (start: string) => isoDate(planWindow(new Date(start)).from) === week;
    await this.choose((c) => ({
      ...c,
      pins: c.pins.filter((p) => !(on && p.item === item && inWeek(p.start))),
      skips: [
        ...c.skips.filter((k) => !(k.item === item && k.week === week)),
        ...(on ? [{ item, week }] : []),
      ],
    }));
  }

  /** Saves a choice (dropping those of past weeks) and plans around it straight away. */
  private async choose(change: (now: Choices) => Choices, moved?: Block) {
    const from = planWindow(new Date()).from;
    const next = change(await this.readChoices());
    this.choices = {
      pins: next.pins.filter((p) => Date.parse(p.end) > from.getTime()),
      skips: next.skips.filter((k) => k.week >= isoDate(from)),
      cuts: (next.cuts ?? []).filter((c) => Date.parse(c.end) > from.getTime()),
      hidden: (next.hidden ?? []).filter((h) => Date.parse(h.end) > from.getTime()),
    };
    // The block that was dragged away must not be kept where it was.
    if (moved && this.plan)
      this.plan = {
        ...this.plan,
        blocks: this.plan.blocks.filter(
          (b) => b.id !== moved.id && !b.id.startsWith(`${moved.id}:`),
        ),
      };
    await app.fileStore?.write(CHOICES_PATH, JSON.stringify(this.choices, null, 2));
    await this.run();
  }

  async refreshGoogle() {
    try {
      this.google = await google.status();
      this.calendars = this.google.connected ? await google.calendars() : [];
    } catch (error) {
      this.error = String(error);
    }
  }

  /** Every event known where you're looking, without those you hid. */
  get eventsSeen(): Fixed[] {
    const hidden = new Set(this.choices.hidden?.map((h) => h.id));
    const all = new Map([...this.seen, ...this.fixed].map((e) => [e.id, e]));
    return [...all.values()].filter((e) => !hidden.has(e.id));
  }

  /** Gets the events between two days, for a week, month or year on the calendar page. */
  async look(from: Date, to: Date) {
    const chosen = app.settings.planner.calendars;
    const key = [from.getTime(), to.getTime(), ...chosen].join();
    this.looking = key;
    const kept = this.looks.get(key);
    this.seen = kept?.events ?? [];
    if (!this.google?.connected || (kept && Date.now() - kept.at < 5 * 60_000)) return;
    try {
      const events = await google.events(this.calendars, chosen, from, to);
      this.looks.set(key, { at: Date.now(), events });
      if (this.looking === key) this.seen = events;
    } catch (error) {
      this.error = String(error);
    }
  }

  /** Plans the two weeks, saves the plan, and updates Google Calendar. */
  async run() {
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      const now = new Date();
      this.choices = await this.readChoices();
      const { from, to } = planWindow(now);
      const settings = app.settings.planner;
      if (this.google?.connected) {
        try {
          this.fixed = await google.events(this.calendars, settings.calendars, from, to);
          this.error = "";
        } catch (error) {
          // Offline: plan around the events seen last time.
          this.error = String(error);
        }
      } else this.fixed = [];
      const hidden = new Set(this.choices.hidden?.map((h) => h.id));
      this.fixed = this.fixed.filter((f) => !f.free && !hidden.has(f.id));
      const plan = makePlan({
        now,
        fixed: this.fixed,
        items: readItems(noteIndex.notes, settings.taskMinutes),
        places: findPlaces(noteIndex.notes),
        settings,
        previous: this.plan,
        choices: this.choices,
      });
      const changed =
        !this.plan || JSON.stringify(strip(plan)) !== JSON.stringify(strip(this.plan));
      this.plan = plan;
      if (changed) await app.fileStore?.write(PLAN_PATH, JSON.stringify(plan, null, 2));
      if (this.google?.connected && this.google.writes && (changed || !this.pushed)) {
        const result = await google.push(from, to, plan.blocks.map(toEvent));
        this.pushed = { at: new Date().toISOString(), result };
      }
    } catch (error) {
      this.error = String(error);
    } finally {
      this.busy = false;
      if (this.again) {
        this.again = false;
        void this.run();
      }
    }
  }
}

function strip(plan: Plan) {
  return { blocks: plan.blocks, unplaced: plan.unplaced };
}

/** A block as an event in the LifeHQ calendar. */
export function toEvent(block: Block): Wanted {
  const lines = [KIND[block.kind]];
  if (block.note) lines.push(block.note);
  if (block.squeezed) lines.push("Squeezed in: there was no room in your usual day.");
  if (block.path) lines.push(`Note: ${block.path}`);
  return {
    id: block.id,
    title: block.title,
    start: block.start,
    end: block.end,
    description: lines.join("\n"),
    color: COLORS[block.kind],
  };
}

export const planner = new Planner();
