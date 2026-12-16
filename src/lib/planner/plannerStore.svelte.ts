import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { findPlaces } from "../places/places";
import { google, type CalendarInfo, type GoogleStatus, type Pushed, type Wanted } from "./google";
import { readItems } from "./items";
import { makePlan, planWindow, type Block, type Fixed, type Plan } from "./schedule";

/**
 * Keeps the plan up to date: on start, a few seconds after your notes change, when the
 * planner settings change, and every 15 minutes (for new events in Google Calendar). The
 * plan is kept per computer in .lifehq/plan.json (not synced: each computer plans for
 * itself), and the computer that writes to Google puts it in the LifeHQ calendar.
 */
export const PLAN_PATH = ".lifehq/plan.json";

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
  fixed = $state<Fixed[]>([]);
  google = $state<GoogleStatus | null>(null);
  calendars = $state<CalendarInfo[]>([]);
  busy = $state(false);
  error = $state("");
  pushed = $state<{ at: string; result: Pushed } | null>(null);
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

  async refreshGoogle() {
    try {
      this.google = await google.status();
      this.calendars = this.google.connected ? await google.calendars() : [];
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
      const plan = makePlan({
        now,
        fixed: this.fixed,
        items: readItems(noteIndex.notes, settings.taskMinutes),
        places: findPlaces(noteIndex.notes),
        settings,
        previous: this.plan,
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
