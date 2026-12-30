import { workByDay } from "./stats";
import { describe, expect, it } from "vitest";
import { linkTasks, moves, needs, pullStatus, type Activity, type PullInfo } from "./automate";
import { boardOf, projectFolder } from "./folder";
import {
  addProjectTask,
  mentions,
  numberTasks,
  projectTasks,
  readProjects,
  takenIds,
} from "./projects";
import { repoNote, repoPaths, type RepoInfo } from "./repoNotes";
import { DEFAULT_STATES, normalizeStates } from "./states";
import { parseNote } from "../vault/frontmatter";
import { findTasks, setTaskMark, toggleTaskLine } from "../vault/tasks";

const PROJECT = `---
type: project
key: LIF
repo: demo/LifeHQ
---
# LifeHQ

- [ ] Map view LIF-7
- [/] Pets LIF-3 📅 2026-12-20
- [ ] Planner LIF-5 (#42)
- [x] Install LifeHQ LIF-1
- [-] Old idea LIF-2
- [ ] Graph tweaks
`;

const notes = [
  { path: "Projects/LifeHQ.md", content: PROJECT },
  {
    path: "Diary/2026-12-16.md",
    content: "- [ ] Fix the tray LIF-9\n- [ ] Unrelated\n- [ ] Polish [[LifeHQ]]",
  },
];

function pull(over: Partial<PullInfo>): PullInfo {
  return {
    number: 1,
    title: "",
    body: "",
    state: "open",
    draft: false,
    mergedAt: "",
    branch: "",
    url: "https://github.com/demo/LifeHQ/pull/1",
    updatedAt: "2026-12-16T10:00:00Z",
    commits: [],
    ...over,
  };
}

describe("project tasks", () => {
  it("reads projects and their tasks, wherever they are", () => {
    const [project] = readProjects(notes);
    expect(project).toMatchObject({ key: "LIF", repo: "demo/LifeHQ", status: "active" });
    const tasks = projectTasks(project, notes);
    expect(tasks.map((t) => `${t.id ?? "-"} ${t.title} [${t.mark}]`)).toEqual([
      "LIF-7 Map view [ ]",
      "LIF-3 Pets [/]",
      "LIF-5 Planner [ ]",
      "LIF-1 Install LifeHQ [x]",
      "LIF-2 Old idea [-]",
      "- Graph tweaks [ ]",
      "LIF-9 Fix the tray [ ]",
      "- Polish [[LifeHQ]] [ ]",
    ]);
    expect(tasks[2].pulls).toEqual([42]);
  });

  it("finds ids in commits, branches and pull requests", () => {
    expect(mentions("feat(map): pins (LIF-7), LIF-07 and lif-3", ["LIF"])).toEqual([
      "LIF-7",
      "LIF-3",
    ]);
    expect(mentions("lif-3-pets-and-things", ["LIF"])).toEqual(["LIF-3"]);
    expect(mentions("XLIF-3 LIF-3x LIF-", ["LIF"])).toEqual([]);
    expect(mentions("anything", [])).toEqual([]);
  });

  it("numbers new tasks with the next free id", () => {
    const numbered = numberTasks(PROJECT, "LIF");
    expect(numbered).toContain("- [ ] Graph tweaks LIF-8");
    expect(numberTasks(numbered, "LIF")).toBe(numbered);
    expect(numberTasks("- [ ] a\n- [ ] b", "LIF", [9])).toBe("- [ ] a LIF-10\n- [ ] b LIF-11");
    expect(addProjectTask("# P", "Write docs", "LIF")).toBe("# P\n- [ ] Write docs LIF-1\n");
  });

  it("keeps the task states in the box", () => {
    const moved = setTaskMark("- [ ] a\n- [/] b", 1, "v");
    expect(findTasks({ path: "x", content: moved }).map((t) => [t.mark, t.done])).toEqual([
      [" ", false],
      ["v", false],
    ]);
    expect(toggleTaskLine(moved, 1)).toBe("- [ ] a\n- [x] b");
    expect(findTasks({ path: "x", content: "- [-] gone" })[0].done).toBe(true);
    expect(
      normalizeStates([
        { mark: "/", label: "Doing", when: ["commit", "bogus"] },
        { mark: "/" },
      ]).map((s) => s.mark),
    ).toEqual([" ", "/", "x"]);
  });
});

describe("moving tasks from GitHub", () => {
  const [project] = readProjects(notes);
  const tasks = projectTasks(project, notes);
  const activity: Activity[] = [
    {
      repo: "demo/lifehq",
      pulls: [
        pull({ number: 40, title: "Map view", branch: "lif-7-map", state: "open" }),
        pull({
          number: 41,
          title: "Pets",
          body: "Closes LIF-3 and LIF-9",
          state: "closed",
          mergedAt: "2026-12-16T11:00:00Z",
        }),
        pull({ number: 42, title: "Planner", draft: true }),
        pull({
          number: 43,
          title: "Old",
          body: "LIF-2",
          state: "closed",
          mergedAt: "2026-12-16T11:00:00Z",
        }),
      ],
      commits: [
        { sha: "abc1234ff", message: "wip: tray LIF-9", date: "2026-12-15T10:00:00Z", url: "c" },
      ],
    },
  ];

  it("links pull requests by id, branch or the task's own #number", () => {
    const links = linkTasks(tasks, activity);
    expect(links.get("LIF-7")!.pulls.map((p) => [p.number, p.status])).toEqual([[40, "open"]]);
    expect(links.get("LIF-5")!.pulls.map((p) => [p.number, p.status])).toEqual([[42, "draft"]]);
    expect(links.get("LIF-9")!.pulls.map((p) => p.number)).toEqual([41]);
    expect(links.get("LIF-9")!.commits.map((c) => c.sha)).toEqual(["abc1234ff"]);
    expect(pullStatus({ state: "closed", draft: false, mergedAt: "" })).toBe("closed");
  });

  it("moves each task to the state its pull request asks for, forward only, once", () => {
    const links = linkTasks(tasks, activity);
    const { moves: planned, seen } = moves(tasks, links, DEFAULT_STATES, {});
    expect(planned.map((m) => `${m.task.id} → [${m.to}] (${m.because})`)).toEqual([
      "LIF-7 → [v] (PR #40 opened)",
      "LIF-3 → [x] (PR #41 merged)",
      "LIF-5 → [/] (PR #42 opened as a draft)",
      "LIF-9 → [x] (PR #41 merged)",
    ]);
    // The cancelled task stays put; nothing moves twice.
    expect(planned.some((m) => m.task.id === "LIF-2")).toBe(false);
    const applied: Record<string, string[]> = {};
    for (const s of seen) applied[s.id] = [...(applied[s.id] ?? []), s.event];
    expect(moves(tasks, links, DEFAULT_STATES, applied).moves).toEqual([]);
  });

  it("never moves a finished task back, except for a closed pull request", () => {
    const done = projectTasks(project, [
      { path: "Projects/LifeHQ.md", content: PROJECT.replace("[ ] Map view", "[x] Map view") },
    ]);
    const links = linkTasks(done, activity);
    expect(moves(done, links, DEFAULT_STATES, {}).moves.some((m) => m.task.id === "LIF-7")).toBe(
      false,
    );
    const review = projectTasks(project, [
      { path: "Projects/LifeHQ.md", content: PROJECT.replace("[ ] Map view", "[v] Map view") },
    ]);
    const closed: Activity[] = [
      {
        repo: "demo/LifeHQ",
        pulls: [pull({ number: 40, branch: "lif-7", state: "closed" })],
        commits: [],
      },
    ];
    const back = moves(review, linkTasks(review, closed), DEFAULT_STATES, {}).moves;
    expect(back.map((m) => [m.task.id, m.to])).toEqual([["LIF-7", "/"]]);
  });
});

describe("repository notes", () => {
  const repo: RepoInfo = {
    full_name: "demo/LifeHQ",
    name: "LifeHQ",
    description: "Personal life\nmanagement",
    url: "https://github.com/demo/LifeHQ",
    homepage: "",
    language: "TypeScript",
    stars: 3,
    forks: 0,
    open_issues: 4,
    private: false,
    archived: false,
    default_branch: "develop",
    pushed_at: "2026-12-16T20:00:00Z",
    topics: ["tauri", "svelte"],
  };

  it("writes the details and keeps what you wrote", () => {
    const made = repoNote(null, repo, { tag: "v0.2.0", name: "", published_at: "", url: "" });
    const fields = parseNote(made).fields;
    expect(fields).toMatchObject({
      type: "repo",
      repo: "demo/LifeHQ",
      stars: "3",
      release: "v0.2.0",
      topics: "tauri, svelte",
    });
    expect(fields.description).toBe("Personal life management");
    const mine = `${made}My notes about it.\n`;
    const updated = repoNote(mine, { ...repo, stars: 4 }, null);
    expect(parseNote(updated).fields.stars).toBe("4");
    expect(parseNote(updated).fields.release).toBeUndefined();
    expect(updated.endsWith("My notes about it.\n")).toBe(true);
    expect(repoNote(updated, { ...repo, stars: 4 }, null)).toBe(updated);
  });

  it("names notes after repositories, with the owner when two share a name", () => {
    const paths = repoPaths(
      [
        repo,
        { ...repo, full_name: "other/LifeHQ" },
        { ...repo, full_name: "me/kestrel", name: "kestrel" },
      ],
      "GitHub",
    );
    expect([...paths.values()]).toEqual([
      "GitHub/demo-LifeHQ.md",
      "GitHub/other-LifeHQ.md",
      "GitHub/kestrel.md",
    ]);
  });

  it("keeps a moved repository note, and avoids the project's name", () => {
    const moved = { path: "Code/Kestrel.md", content: "---\ntype: repo\nrepo: me/kestrel\n---\n" };
    const paths = repoPaths(
      [repo, { ...repo, full_name: "me/kestrel", name: "kestrel" }],
      "GitHub",
      [...notes, moved],
    );
    expect([...paths.values()]).toEqual(["GitHub/LifeHQ repo.md", "Code/Kestrel.md"]);
  });
});

describe("projects as folders", () => {
  const inFolder = [
    { path: "Projects/App/App.md", content: "---\ntype: project\nkey: APP\n---\n" },
    { path: "Projects/App/App board.md", content: "---\ntype: board\n---\n- [ ] One APP-1" },
    { path: "Projects/App/Ideas/Later.md", content: "- [ ] Two" },
    { path: "Projects/Other.md", content: "- [ ] Not this one" },
  ];
  it("counts the tasks of every note in the folder", () => {
    const [app] = readProjects(inFolder);
    expect(projectTasks(app, inFolder).map((t) => t.title)).toEqual(["One", "Two"]);
    expect(boardOf(app.path, inFolder)).toBe("Projects/App/App board.md");
  });
  it("still finds the folder when the note was renamed, and none for a single note", () => {
    const renamed = [{ ...inFolder[0], path: "Projects/App/Main.md" }, inFolder[1]];
    expect(projectFolder("Projects/App/Main.md", renamed)).toBe("Projects/App");
    expect(projectFolder("Projects/Other.md", inFolder)).toBeNull();
    expect(projectFolder("Alone.md", inFolder)).toBeNull();
  });
  it("numbers a new task after the ones in other notes", () => {
    const taken = takenIds("APP", inFolder);
    expect(addProjectTask("", "Three", "APP", taken)).toContain("Three APP-2");
  });
  it("knows which states need a pull request", () => {
    expect(DEFAULT_STATES.map(needs)).toEqual([null, null, "open", "merged"]);
  });
});

describe("a project's last days", () => {
  it("counts commits and time on their own day, up to today", () => {
    const today = new Date(2026, 11, 30, 21);
    const at = (d: number, h: number) => new Date(2026, 11, d, h).toISOString();
    const days = workByDay(
      [{ date: at(30, 0) }, { date: at(30, 20) }, { date: at(29, 23) }, { date: at(1, 9) }],
      [{ start: at(28, 10), minutes: 50 }],
      today,
      3,
    );
    expect(days.map((d) => [d.day.getDate(), d.commits, d.minutes])).toEqual([
      [28, 0, 50],
      [29, 1, 0],
      [30, 2, 0],
    ]);
  });
});
