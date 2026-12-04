import { MemoryStore } from "../../fs/memoryStore";
import { Vault } from "../../vault/vault";
import { PROGRAMS, type ConsoleContext } from "./programs";

function context(seed: Record<string, string> = {}) {
  const opened: string[] = [];
  const ctx: ConsoleContext = {
    vault: new Vault(new MemoryStore(seed)),
    openInApp: (t) => opened.push(t),
    music: { toggle() {}, next() {}, previous() {}, openYoutube() {}, title: "", playing: false },
  };
  return { ctx, opened };
}

describe("hub console programs", () => {
  it("diary: typing adds a stamped entry that the next start shows", async () => {
    const { ctx } = context();
    await PROGRAMS.diary.run("Walked to the lake", ctx);
    const lines = await PROGRAMS.diary.start(ctx);
    expect(lines[0]).toMatch(/^\[\d\d:\d\d\] Walked to the lake$/);
  });

  it("tasks: add, then complete by number", async () => {
    const { ctx } = context();
    await PROGRAMS.tasks.run("add Water the plants", ctx);
    expect(await PROGRAMS.tasks.start(ctx)).toEqual(["1. [ ] Water the plants"]);
    await PROGRAMS.tasks.run("1", ctx);
    expect(await PROGRAMS.tasks.start(ctx)).toEqual(["Nothing to do. Enjoy it."]);
  });

  it("notes: search, then open a result in the app", async () => {
    const { ctx, opened } = context({ "Books/Dune.md": "spice", "Other.md": "x" });
    expect(await PROGRAMS.notes.run("spice", ctx)).toEqual(["1. Dune"]);
    await PROGRAMS.notes.run("open 1", ctx);
    expect(opened).toEqual(["Books/Dune.md"]);
  });

  it("dashboard: 'open' switches to the app", async () => {
    const { ctx, opened } = context();
    await PROGRAMS.dashboard.run("open", ctx);
    expect(opened).toEqual(["dashboard"]);
  });
});
