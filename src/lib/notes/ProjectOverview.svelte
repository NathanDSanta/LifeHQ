<script lang="ts">
  import { newNote } from "../app/create";
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { noteTitle } from "../fs/path";
  import { github } from "../github/githubStore.svelte";
  import { repoPage } from "../github/page.svelte";
  import { ago } from "../github/web";
  import { addDays } from "../dashboard/calendar";
  import { planner } from "../planner/plannerStore.svelte";
  import { markTask, taskMenu } from "../planner/taskMenu";
  import { minutesBetween, planWindow } from "../planner/schedule";
  import { boardOf, projectFolder } from "../projects/folder";
  import { addTask, makeFolder } from "../projects/open";
  import { projectTasks, readProjects } from "../projects/projects";
  import { stateLabel } from "../projects/states";
  import { workByDay } from "../projects/stats";
  import TaskRing from "../projects/TaskRing.svelte";
  import WorkChart from "../projects/WorkChart.svelte";
  import { studyTimer } from "../timer/timer.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { dayLabel } from "../vault/daily";
  import { formatDuration } from "../vault/duration";
  import { plainLinks } from "../vault/links";
  import { CLOSED_MARKS } from "../vault/tasks";

  /** A project at a glance, above what you write about it. */
  let {
    path,
    onboard,
    ongithub,
    onfollow,
  }: { path: string; onboard: () => void; ongithub: () => void; onfollow: () => void } = $props();

  const WEEKS = 4;

  const notes = $derived(noteIndex.notes);
  const project = $derived(readProjects(notes).find((p) => p.path === path));
  const tasks = $derived(project ? projectTasks(project, notes) : []);
  const states = $derived(
    app.settings.github.states.map((s) => ({
      mark: s.mark,
      label: s.label,
      count: tasks.filter((t) => t.mark.toLowerCase() === s.mark).length,
    })),
  );
  const open = $derived(tasks.filter((t) => !CLOSED_MARKS.includes(t.mark)));
  const next = $derived(
    [
      ...open.filter((t) => t.mark !== " "),
      ...open.filter((t) => t.mark === " ").sort((a, b) => b.priority - a.priority),
    ].slice(0, 5),
  );
  const due = $derived(
    open.filter((t) => t.due).sort((a, b) => a.due!.localeCompare(b.due!)) as {
      due: string;
      title: string;
    }[],
  );

  const folder = $derived(projectFolder(path, notes));
  const board = $derived(boardOf(path, notes));
  const others = $derived(
    folder
      ? notes.filter((n) => n.path.startsWith(`${folder}/`) && n.path !== path && n.path !== board)
      : [],
  );

  const monday = $derived(planWindow(new Date()).from);
  const planned = $derived(
    (planner.plan?.blocks ?? [])
      .filter(
        (b) =>
          b.path && (b.path === path || tasks.some((t) => t.path === b.path && t.line === b.line)),
      )
      .filter((b) => new Date(b.start) >= monday && new Date(b.start) < addDays(monday, 7))
      .reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0),
  );
  const spent = $derived(
    studyTimer.minutes((s) => s.project === path && Date.parse(s.start) >= monday.getTime()),
  );

  const repo = $derived(
    project?.repo ? (github.info(project.repo)?.full_name ?? project.repo) : null,
  );
  const known = $derived(repo ? github.activity(repo) : undefined);
  const pulls = $derived((known?.pulls ?? []).filter((p) => p.state === "open"));
  const commits = $derived(known?.commits ?? []);
  const latest = $derived([...commits].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5));

  const work = $derived(
    workByDay(
      commits,
      studyTimer.sessions.filter((s) => s.project === path),
      new Date(),
      WEEKS * 7,
    ),
  );
  const worked = $derived(work.some((d) => d.commits || d.minutes));

  let draft = $state("");
  async function add() {
    const text = draft.trim();
    if (!text || !project) return;
    draft = "";
    await addTask(project, text);
  }
</script>

<div class="overview">
  <dl class="figures">
    <div>
      <dt>This week</dt>
      <dd>{spent || planned ? formatDuration(spent || planned) : "0m"}</dd>
      <p>
        {spent && planned ? `of ${formatDuration(planned)} planned` : planned ? "planned" : "timed"}
      </p>
    </div>
    <div>
      <dt>Next due</dt>
      <dd>{due.length ? dayLabel(due[0].due) : "Nothing"}</dd>
      <p>{due.length ? plainLinks(due[0].title) : "no task has a date"}</p>
    </div>
    {#if repo}
      <div>
        <dt>Open pull requests</dt>
        <dd>{pulls.length}</dd>
        <p>
          {pulls.length
            ? `${pulls.filter((p) => !p.draft).length} ready to merge`
            : "nothing waiting"}
        </p>
      </div>
      <div>
        <dt>Latest release</dt>
        <dd>{known?.release?.tag ?? "None"}</dd>
        <p>{known?.release ? ago(known.release.published_at) : "not released yet"}</p>
      </div>
    {/if}
  </dl>

  <div class="charts" class:one={!worked}>
    {#if worked}<section class="card"><WorkChart days={work} /></section>{/if}
    <section class="card"><TaskRing {states} onopen={onboard} /></section>
  </div>

  <div class="lists">
    <section>
      <header>
        <h3>Next up</h3>
        <button class="link" onclick={onboard}>Board</button>
      </header>
      {#each next as task (task.path + task.line)}
        <div class="task">
          <button
            class="ghost icon"
            title="Done"
            aria-label="Mark as done: {plainLinks(task.title)}"
            onclick={() => markTask(task, "x")}
          >
            <LucideIcon name="square" />
          </button>
          <button
            class="ghost row"
            onclick={() => app.open(task.path, task.line)}
            oncontextmenu={(e) => contextMenu.show(e, taskMenu(task))}
          >
            <span class="title">{plainLinks(task.title)}</span>
            <span>
              {task.due ? dayLabel(task.due) : task.mark !== " " ? stateLabel(task.mark) : ""}
            </span>
          </button>
        </div>
      {/each}
      <input
        bind:value={draft}
        placeholder={tasks.length && !open.length ? "All done. Add another task" : "Add a task"}
        aria-label="Add a task"
        onkeydown={(e) => e.key === "Enter" && void add()}
      />
    </section>

    <section>
      <header>
        <h3>Latest commits</h3>
        {#if repo}<button class="link" onclick={ongithub}>GitHub</button>{/if}
      </header>
      {#if repo}
        {#each latest as commit (commit.sha)}
          <button class="ghost row" onclick={() => repoPage.open(repo, "commits", commit.sha)}>
            <span class="title">{commit.message.split("\n")[0]}</span>
            <span>{ago(commit.date)}</span>
          </button>
        {:else}
          <p class="muted">
            {github.status?.signedIn ? "None lately" : "Sign in to GitHub in Settings to see them"}
          </p>
        {/each}
      {:else}
        <p class="muted">
          <button class="link" onclick={onfollow}>Choose its repository</button> to see its commits, issues
          and releases here
        </p>
      {/if}
    </section>

    <section>
      <header>
        <h3>Notes</h3>
        {#if folder}<button class="link" onclick={() => newNote(folder)}>New</button>{/if}
      </header>
      {#each others as note (note.path)}
        <button class="ghost row" onclick={() => app.open(note.path)}>
          <span class="title">{noteTitle(note.path)}</span>
        </button>
      {:else}
        <p class="muted">
          {#if folder}None besides this one
          {:else}
            This project is a single note.
            <button class="link" onclick={() => makeFolder(path)}>Give it a folder</button>
          {/if}
        </p>
      {/each}
    </section>
  </div>
</div>

<style>
  .overview {
    display: flex;
    flex-direction: column;
    gap: 24px;
    margin-bottom: 32px;
    padding-bottom: 32px;
    border-bottom: 1px solid var(--line);
  }
  .figures {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(152px, 1fr));
    gap: 16px 24px;
    margin: 0;
  }
  .figures > div {
    min-width: 0;
  }
  dt,
  .figures p {
    font-size: 13px;
    line-height: 20px;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  dd {
    margin: 0;
    font: 400 28px/36px var(--title);
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .charts {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 3fr);
    gap: 16px;
  }
  .charts.one {
    grid-template-columns: minmax(0, 360px);
  }
  .card {
    display: flex;
    flex-direction: column;
    padding: 20px;
    border-radius: var(--radius);
    background: var(--panel);
    box-shadow: 0 0 0 1px var(--line);
  }
  .lists {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px 32px;
  }
  @container note (max-width: 860px) {
    .charts,
    .lists {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  header {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
  }
  .task {
    display: flex;
    margin-left: -8px;
  }
  .task .icon {
    flex: none;
    color: var(--muted);
  }
  .row {
    width: calc(100% + 16px);
    margin: 0 -8px;
    padding: 0 8px;
    justify-content: flex-start;
    font-size: 13px;
    color: var(--muted);
  }
  .task .row {
    flex: 1;
    width: auto;
    min-width: 0;
    margin-left: 0;
    padding-left: 4px;
  }
  .title {
    flex: 1;
    min-width: 0;
    text-align: left;
    font-size: 14px;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  input {
    width: calc(100% + 16px);
    margin: 4px -8px 0;
    padding: 0 8px;
    background: transparent;
  }
  input:hover {
    background: var(--panel-2);
  }
</style>
