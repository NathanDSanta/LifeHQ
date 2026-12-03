import type { Vault } from "../../vault/vault";
import { addDiaryEntry, diaryEntries } from "../../vault/diary";
import { appendTask, findTasks, toggleTaskLine } from "../../vault/tasks";
import { plainLinks } from "../../vault/links";
import type { HubAction } from "../tags";

/** What a console program can reach. */
export interface ConsoleContext {
  vault: Vault;
  /** Leaves the hub and shows a view or note in normal mode. */
  openInApp: (target: string) => void;
  music: {
    toggle(): void;
    next(): void;
    previous(): void;
    openYoutube(): void;
    title: string;
    playing: boolean;
  };
}

/** Each piece of furniture opens one small text program. */
export interface ConsoleProgram {
  title: string;
  help: string[];
  start(ctx: ConsoleContext): Promise<string[]>;
  run(input: string, ctx: ConsoleContext): Promise<string[]>;
}

const diary: ConsoleProgram = {
  title: "DIARY",
  help: ["Type anything to add a time-stamped entry.", "open  - open today in the editor"],
  async start({ vault }) {
    const path = await vault.openDaily(new Date());
    const entries = diaryEntries(await vault.read(path));
    if (!entries.length) return ["No entries yet today."];
    return entries.map((e) => `[${e.time}] ${plainLinks(e.text.split("\n")[0])}`);
  },
  async run(input, ctx) {
    if (input === "open") return open(ctx, "diary");
    const path = await addDiaryEntry(ctx.vault, input);
    return [`Saved to ${path.split("/").pop()}.`];
  },
};

async function openTasks(vault: Vault) {
  const notes = await vault.allNotes();
  return notes.flatMap(findTasks).filter((t) => !t.done);
}

const tasks: ConsoleProgram = {
  title: "TASKS",
  help: ["add <text>  - new task in today's diary", "<number>    - mark a task done"],
  async start({ vault }) {
    const open = await openTasks(vault);
    return open.length
      ? open.map((t, i) => `${i + 1}. [ ] ${t.text}`)
      : ["Nothing to do. Enjoy it."];
  },
  async run(input, ctx) {
    const { vault } = ctx;
    if (input.startsWith("add ")) {
      const path = await vault.openDaily(new Date());
      await vault.save(path, appendTask(await vault.read(path), input.slice(4).trim()));
      return ["Task added.", ...(await this.start(ctx))];
    }
    const n = Number(input);
    const task = (await openTasks(vault))[n - 1];
    if (!task) return ["Unknown command. Type 'help'."];
    await vault.save(task.path, toggleTaskLine(await vault.read(task.path), task.line));
    return [`Done: ${task.text} ✓`, ...(await this.start(ctx))];
  },
};

let lastResults: string[] = [];

const notes: ConsoleProgram = {
  title: "NOTES",
  help: ["<words>   - search notes", "open <n>  - open result n in the editor"],
  async start({ vault }) {
    const all = await vault.allNotes();
    return [`${all.length} notes in your vault. Type to search.`];
  },
  async run(input, ctx) {
    const pick = /^open (\d+)$/.exec(input);
    if (pick && lastResults[+pick[1] - 1]) return open(ctx, lastResults[+pick[1] - 1]);
    const found = (await ctx.vault.search(input)).slice(0, 9);
    lastResults = found.map((n) => n.path);
    return found.length ? found.map((n, i) => `${i + 1}. ${n.title}`) : ["No matches."];
  },
};

const music: ConsoleProgram = {
  title: "MUSIC",
  help: ["play / pause  - toggle", "next / prev", "youtube       - open YouTube Music"],
  async start({ music }) {
    return [
      music.title
        ? `${music.playing ? "▶" : "❚❚"} ${music.title}`
        : "Nothing playing. Type 'play'.",
    ];
  },
  async run(input, ctx) {
    const m = ctx.music;
    if (input === "play" || input === "pause") m.toggle();
    else if (input === "next") m.next();
    else if (input === "prev") m.previous();
    else if (input === "youtube") m.openYoutube();
    else return ["Unknown command. Type 'help'."];
    return ["OK."];
  },
};

/** Furniture that simply opens a screen of the normal app. */
function opener(title: string, view: string): ConsoleProgram {
  return {
    title,
    help: ["open  - show it in the app"],
    async start() {
      return [`Type 'open' to show the ${view} in the app.`];
    },
    async run(input, ctx) {
      return input === "open" ? open(ctx, view) : ["Type 'open', or 'exit' to leave."];
    },
  };
}

function open(ctx: ConsoleContext, target: string): string[] {
  ctx.openInApp(target);
  return ["Opening…"];
}

export const PROGRAMS: Record<Exclude<HubAction, "seat">, ConsoleProgram> = {
  diary,
  tasks,
  notes,
  music,
  dashboard: opener("DASHBOARD", "dashboard"),
  calendar: opener("CALENDAR", "diary"),
  settings: opener("SETTINGS", "settings"),
};
