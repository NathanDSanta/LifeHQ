import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { readItems, taskTitle } from "../planner/items";
import { planner } from "../planner/plannerStore.svelte";
import { minutesBetween, type Block } from "../planner/schedule";
import { markTask } from "../planner/taskMenu";
import { notify } from "../ui/notify.svelte";
import { formatDuration } from "../vault/duration";
import { findTasks } from "../vault/tasks";
import { pause, phase, wake, type Running, type Session, type Subject } from "./timer";

/** The timer running on this computer (not synced), and every finished one (synced). */
const TIMER = ".lifehq/timer.json";
const LOG = ".lifehq/time.json";

/**
 * Times what you're doing. It never starts by itself: when something in your week begins,
 * it asks whether you're doing it.
 */
class StudyTimer {
  running = $state<Running | null>(null);
  sessions = $state<Session[]>([]);
  rhythm = $state("none");
  now = $state(Date.now());
  /** Blocks you said "not now" to. */
  private declined = $state<string[]>([]);
  private turn = 0;
  private rang = false;

  async start() {
    this.sessions = await this.readLog();
    try {
      const saved = JSON.parse((await app.fileStore?.read(TIMER)) ?? "null");
      this.rhythm = saved?.rhythm ?? "none";
      if (saved?.running?.title) this.resumeFrom(saved.running);
    } catch {
      // Nothing was running.
    }
    setInterval(() => this.tick(), 1000);
  }

  private resumeFrom(saved: Running) {
    const { run, slept } = wake(saved, Date.now());
    this.running = run;
    this.turn = phase(run, Date.now()).turn;
    if (slept) notify.show(`The timer for ${run.title} is paused: LifeHQ was closed`, "info", 6000);
  }

  private tick() {
    this.now = Date.now();
    const run = this.running;
    if (!run || run.since === null) return;
    const { run: woken, slept } = wake(run, this.now);
    if (slept) {
      this.running = woken;
      void this.save();
      return notify.show(
        `The timer for ${run.title} paused while the computer slept`,
        "info",
        6000,
      );
    }
    // A minute is as much as is lost when the app is closed.
    if (this.now - run.seen >= 60_000) {
      this.running = { ...run, seen: this.now };
      void this.save();
    }
    const at = phase(run, this.now);
    if (at.turn !== this.turn) {
      this.turn = at.turn;
      this.ring(at.resting ? "Time for a break" : `Back to ${run.title}`);
    }
    if (run.goal && !this.rang && at.worked >= run.goal * 60_000) {
      this.rang = true;
      this.ring(`That was the ${formatDuration(run.goal)} you planned for ${run.title}`);
    }
  }

  /** Says it, and plays two soft notes: the window is often behind another one. */
  private ring(text: string) {
    notify.show(text, "info", 8000);
    try {
      const audio = new AudioContext();
      [660, 880].forEach((pitch, i) => {
        const at = audio.currentTime + i * 0.18;
        const note = audio.createOscillator();
        const volume = audio.createGain();
        note.frequency.value = pitch;
        volume.gain.setValueAtTime(0.0001, at);
        volume.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
        volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
        note.connect(volume).connect(audio.destination);
        note.start(at);
        note.stop(at + 0.5);
      });
      setTimeout(() => void audio.close(), 1500);
    } catch {
      // No sound on this computer: the message is enough.
    }
  }

  /** What the week says you'd be doing now, unless you're timing something or declined. */
  get suggestion(): Block | null {
    if (this.running) return null;
    return (
      (planner.plan?.blocks ?? []).find(
        (b) =>
          b.item &&
          b.kind !== "trip" &&
          Date.parse(b.start) <= this.now &&
          // With less than five minutes left there is nothing to time.
          Date.parse(b.end) - this.now > 5 * 60_000 &&
          !this.declined.includes(`${b.item} ${b.start}`) &&
          // Timed already, and finished: that was the answer.
          !this.sessions.some((s) => s.item === b.item && Date.parse(s.end) > Date.parse(b.start)),
      ) ?? null
    );
  }

  decline(block: Block) {
    this.declined = [...this.declined, `${block.item} ${block.start}`];
  }

  subjectOf(block: Block): Subject {
    const item = readItems(noteIndex.notes, app.settings.planner.taskMinutes).find(
      (i) => i.id === block.item,
    );
    return {
      title: block.title,
      item: block.item,
      path: block.path,
      line: block.line,
      kind: block.kind,
      project: item?.kind === "project" ? item.path : item?.project,
      goal: minutesBetween(block.start, block.end),
    };
  }

  /** Starts timing something; what was running is finished first. */
  async begin(subject: Subject) {
    if (this.running) await this.finish(false);
    const now = Date.now();
    this.now = now;
    this.turn = 0;
    this.rang = false;
    this.running = {
      ...subject,
      started: new Date(now).toISOString(),
      spent: 0,
      since: now,
      seen: now,
      rhythm: this.rhythm,
    };
    await this.save();
  }

  toggle() {
    const run = this.running;
    if (!run) return;
    const now = Date.now();
    this.now = now;
    this.running = run.since === null ? { ...run, since: now, seen: now } : pause(run, now);
    void this.save();
  }

  setRhythm(id: string) {
    this.rhythm = id;
    void this.save();
  }

  /** Stops, writes down the time, and offers to tick the task. */
  async finish(ask = true) {
    const run = this.running;
    if (!run) return;
    const minutes = Math.round(phase(run, Date.now()).worked / 60_000);
    this.running = null;
    await this.save();
    if (minutes < 1) return notify.show("Under a minute: not written down");
    const { title, item, path, kind, project } = run;
    const session: Session = {
      title,
      item,
      path,
      kind,
      project,
      start: run.started,
      end: new Date().toISOString(),
      minutes,
    };
    // Read again: another computer may have added to it.
    this.sessions = [...(await this.readLog()), session];
    await app.fileStore?.write(LOG, JSON.stringify(this.sessions));
    if (!ask) return;
    const task = kind === "task" && path ? this.taskOf(path, title) : undefined;
    notify.show(
      `${formatDuration(minutes)} on ${title}`,
      "info",
      8000,
      task ? { label: "It's done", run: () => markTask(task, "x") } : undefined,
    );
  }

  /** Forgets the running timer without writing it down. */
  discard() {
    const run = this.running;
    this.running = null;
    void this.save();
    const block = this.suggestion;
    if (block && block.item === run?.item) this.decline(block);
    if (run)
      notify.show("Timer thrown away", "info", 6000, {
        label: "Undo",
        run: () => {
          this.running = { ...run, seen: Date.now() };
          void this.save();
        },
      });
  }

  /** Minutes written down for what matches, plus the running timer's. */
  minutes(match: (s: Pick<Session, "start" | "item" | "project">) => boolean): number {
    const past = this.sessions.filter(match).reduce((sum, s) => sum + s.minutes, 0);
    const run = this.running;
    const live = run && match({ start: run.started, item: run.item, project: run.project });
    return past + (live ? Math.floor(phase(run, this.now).worked / 60_000) : 0);
  }

  private taskOf(path: string, title: string) {
    const note = noteIndex.notes.find((n) => n.path === path);
    return note && findTasks(note).find((t) => !t.done && taskTitle(t.text) === title);
  }

  private async readLog(): Promise<Session[]> {
    try {
      const saved = JSON.parse((await app.fileStore?.read(LOG)) ?? "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  private async save() {
    await app.fileStore?.write(
      TIMER,
      JSON.stringify({ running: this.running, rhythm: this.rhythm }),
    );
  }
}

export const studyTimer = new StudyTimer();
