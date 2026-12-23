<script lang="ts">
  import { newNote } from "../app/create";
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { noteTitle } from "../fs/path";
  import { github } from "../github/githubStore.svelte";
  import { repoPage } from "../github/page.svelte";
  import { ago } from "../github/web";
  import { planner } from "../planner/plannerStore.svelte";
  import { taskMenu } from "../planner/taskMenu";
  import { minutesBetween, planWindow } from "../planner/schedule";
  import { pullStatus } from "../projects/automate";
  import { boardOf, projectFolder } from "../projects/folder";
  import { makeFolder, openBoard } from "../projects/open";
  import { projectTasks, readProjects } from "../projects/projects";
  import { stateLabel } from "../projects/states";
  import { describeRepo } from "../repos/repos";
  import { localRepos } from "../repos/repoStore.svelte";
  import { studyTimer } from "../timer/timer.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { formatDuration } from "../vault/duration";
  import { plainLinks } from "../vault/links";
  import { CLOSED_MARKS } from "../vault/tasks";

  /** A project at a glance, above what you write about it. */
  let { path }: { path: string } = $props();

  const notes = $derived(noteIndex.notes);
  const project = $derived(readProjects(notes).find((p) => p.path === path));
  const tasks = $derived(project ? projectTasks(project, notes) : []);
  const states = $derived(
    app.settings.github.states.map((s) => ({
      ...s,
      count: tasks.filter((t) => t.mark.toLowerCase() === s.mark).length,
    })),
  );
  const total = $derived(states.reduce((sum, s) => sum + s.count, 0));
  const doing = $derived(tasks.filter((t) => !CLOSED_MARKS.includes(t.mark) && t.mark !== " "));
  const next = $derived(
    [
      ...doing,
      ...tasks.filter((t) => t.mark === " ").sort((a, b) => b.priority - a.priority),
    ].slice(0, 4),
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
      .filter((b) => {
        const days = (Date.parse(b.start) - monday.getTime()) / 86_400_000;
        return days >= 0 && days < 7;
      })
      .reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0),
  );
  const spent = $derived(
    studyTimer.minutes((s) => s.project === path && Date.parse(s.start) >= monday.getTime()),
  );

  const repo = $derived(
    project?.repo ? (github.info(project.repo)?.full_name ?? project.repo) : null,
  );
  const known = $derived(repo ? github.activity(repo) : undefined);
  const local = $derived(localRepos.of(repo));
  const open = $derived((known?.pulls ?? []).filter((p) => p.state === "open").slice(0, 3));
  const commits = $derived((known?.commits ?? []).slice(0, 3));
</script>

<div class="overview">
  <section class="tasks">
    <header>
      <h3>Tasks</h3>
      <button class="link" onclick={() => openBoard(path)}>Board</button>
    </header>
    {#if total}
      <div class="bar" aria-hidden="true">
        {#each states.filter((s) => s.count) as s (s.mark)}
          <span
            style:flex-grow={s.count}
            style:background="color-mix(in srgb, var(--accent) {s.mark === ' '
              ? 0
              : Math.round(((states.indexOf(s) + 1) / states.length) * 100)}%, var(--panel-2))"
            title="{s.count} {s.label.toLowerCase()}"
          ></span>
        {/each}
      </div>
      <p class="muted small">
        {states
          .filter((s) => s.count)
          .map((s) => `${s.count} ${s.label.toLowerCase()}`)
          .join(" · ")}
      </p>
    {/if}
    {#each next as task (task.path + task.line)}
      <button
        class="ghost row"
        onclick={() => app.open(task.path, task.line)}
        oncontextmenu={(e) => contextMenu.show(e, taskMenu(task))}
      >
        <span class="title">{plainLinks(task.title)}</span>
        {#if task.mark !== " "}<span>{stateLabel(task.mark)}</span>{/if}
      </button>
    {:else}
      <p class="muted">{total ? "All done" : "No tasks yet: add them on its board"}</p>
    {/each}
  </section>

  {#if repo}
    <section>
      <header>
        <h3>{repo.split("/")[1]}</h3>
        <button class="link" onclick={() => repoPage.open(repo)}>Manage</button>
      </header>
      <p class="muted small">
        {[
          known?.release?.tag,
          local
            ? `${local.branch ?? "no branch"} here, ${(describeRepo(local).short || "up to date").toLowerCase()}`
            : "Not on this computer",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {#each open as pull (pull.number)}
        <button class="ghost row" onclick={() => repoPage.open(repo, "pulls", pull.number)}>
          <span class="mark" class:good={pullStatus({ ...pull, mergedAt: "" }) === "open"}>
            <LucideIcon name="git-pull-request" />
          </span>
          <span class="title">{pull.title}</span>
          <span>#{pull.number}</span>
        </button>
      {/each}
      {#each commits as commit (commit.sha)}
        <button class="ghost row" onclick={() => repoPage.open(repo, "commits", commit.sha)}>
          <span class="mark"><LucideIcon name="git-commit-horizontal" /></span>
          <span class="title">{commit.message.split("\n")[0]}</span>
          <span>{ago(commit.date)}</span>
        </button>
      {/each}
    </section>
  {/if}

  <section>
    <header>
      <h3>Notes</h3>
      {#if folder}<button class="link" onclick={() => newNote(folder)}>New</button>{/if}
    </header>
    {#each others as note (note.path)}
      <button class="ghost row" onclick={() => app.open(note.path)}>
        <span class="mark"><LucideIcon name="file-text" /></span>
        <span class="title">{noteTitle(note.path)}</span>
      </button>
    {:else}
      {#if folder}<p class="muted">Nothing besides this one and the board</p>
      {:else}
        <p class="muted">
          This project is a single note.
          <button class="link" onclick={() => makeFolder(path)}>Give it a folder</button>
        </p>
      {/if}
    {/each}
  </section>

  {#if planned || spent}
    <section>
      <header><h3>This week</h3></header>
      <p class="time">
        <b>{formatDuration(spent || planned)}</b>
        <span class="muted">
          {spent ? `timed${planned ? ` of ${formatDuration(planned)} planned` : ""}` : "planned"}
        </span>
      </p>
    </section>
  {/if}
</div>

<style>
  .overview {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px 32px;
    margin-bottom: 32px;
    padding-bottom: 24px;
    border-bottom: 1px solid var(--line);
  }
  @container note (max-width: 600px) {
    .overview {
      grid-template-columns: 1fr;
    }
  }
  section {
    min-width: 0;
  }
  header {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
  }
  .bar {
    display: flex;
    gap: 2px;
    height: 6px;
    margin: 8px 0;
    border-radius: 3px;
    overflow: hidden;
  }
  .bar span {
    min-width: 4px;
    transition: flex-grow var(--move);
  }
  .row {
    width: calc(100% + 16px);
    margin: 0 -8px;
    padding: 0 8px;
    justify-content: flex-start;
    font-size: 13px;
    color: var(--muted);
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
  .mark {
    display: inline-flex;
  }
  .good {
    color: var(--good);
  }
  .time b {
    font: 400 24px/32px var(--title);
  }
</style>
