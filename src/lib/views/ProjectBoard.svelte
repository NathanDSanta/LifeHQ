<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { github } from "../github/githubStore.svelte";
  import { priorityLabel } from "../planner/items";
  import {
    addProjectTask,
    mentions,
    numberTasks,
    projectTasks,
    readProjects,
    takenIds,
    type ProjectTask,
  } from "../projects/projects";
  import { needs } from "../projects/automate";
  import { boardOf } from "../projects/folder";
  import MoveTask from "../projects/MoveTask.svelte";
  import { CANCELLED, stateLabel } from "../projects/states";
  import { repoPage } from "../github/page.svelte";
  import { web } from "../github/web";
  import { localRepos } from "../repos/repoStore.svelte";
  import { notify } from "../ui/notify.svelte";
  import { changeNote, taskMenu, markTask } from "../planner/taskMenu";
  import { contextMenu } from "../ui/menu.svelte";
  import { dayLabel } from "../vault/daily";
  import { plainLinks } from "../vault/links";
  import { flip } from "svelte/animate";
  import { crossfade } from "svelte/transition";
  import { ease } from "../ui/motion";

  /**
   * A project's tasks in columns, one per state (Settings → GitHub → Task states). Drag a
   * card to move it; GitHub moves them too, as pull requests open and merge.
   */
  let { path }: { path: string } = $props();

  const project = $derived(readProjects(noteIndex.notes).find((p) => p.path === path) ?? null);
  const tasks = $derived(project ? projectTasks(project, noteIndex.notes) : []);
  const columns = $derived([
    ...app.settings.github.states.map((s) => ({ mark: s.mark, label: s.label })),
    CANCELLED,
  ]);
  const byMark = $derived(
    new Map(
      columns.map((c) => [
        c.mark,
        tasks.filter((t) => t.mark === c.mark || (c.mark === "x" && t.mark === "X")),
      ]),
    ),
  );
  /** Where new tasks are written. */
  const home = $derived(boardOf(path, noteIndex.notes) ?? path);
  let draft = $state("");
  let showCancelled = $state(false);

  /** The move waiting for a pull request. */
  let asking = $state<{ task: ProjectTask; mark: string; need: "open" | "merged" } | null>(null);
  let checking = $state(false);

  /** The task as it is written now: its line moves when the note is edited. */
  const fresh = (task: ProjectTask) =>
    (task.id && tasks.find((t) => t.id === task.id)) ||
    tasks.find((t) => t.path === task.path && t.line === task.line);

  /** Moves a task; a state that means something on GitHub is checked there first. */
  async function move(task: ProjectTask, mark: string) {
    if (task.mark === mark || checking) return;
    const state = app.settings.github.states.find((s) => s.mark === mark);
    const need = needs(state);
    const { repo, key } = task.project;
    if (!repo || !key || !github.status?.signedIn) return markTask(task, mark);
    if (!task.id) {
      // Its id is how GitHub names it.
      const taken = takenIds(key, noteIndex.notes);
      await changeNote(task.path, (content) => numberTasks(content, key, taken));
      task = fresh(task) ?? task;
    }
    if (!need || !task.id) {
      await markTask(task, mark);
      if (state?.when.includes("commit")) offerBranch(task);
      return;
    }
    const done = () => github.links.get(task.id!)?.pulls.some((p) => p.status === need);
    checking = true;
    try {
      if (!done()) await github.readPulls(repo);
    } catch (error) {
      notify.show(String(error), "error");
    } finally {
      checking = false;
    }
    if (done()) await markTask(fresh(task) ?? task, mark);
    else asking = { task, mark, need };
  }

  async function finishMove() {
    if (!asking) return;
    const { task, mark } = asking;
    asking = null;
    await markTask(fresh(task) ?? task, mark);
    notify.show(`${task.id} is now ${stateLabel(mark).toLowerCase()}`);
  }

  function writePull(task: ProjectTask, number: number) {
    const { path: note, line } = fresh(task) ?? task;
    return changeNote(note, (content) =>
      content
        .split("\n")
        .map((text, i) => (i === line ? `${text.trimEnd()} #${number}` : text))
        .join("\n"),
    );
  }

  /** Starting a task is when its branch is made: one click, if there isn't one. */
  function offerBranch(task: ProjectTask) {
    const { repo, key } = task.project;
    const known = Object.keys(github.activity(repo!)?.branches ?? {});
    if (known.some((b) => mentions(b, [key!]).includes(task.id!))) return;
    const words =
      task.title
        .toLowerCase()
        .normalize("NFD")
        .match(/[a-z0-9]+/g) ?? [];
    const branch = [task.id!.toLowerCase(), ...words.slice(0, 5)].join("-");
    notify.show(`${task.id} is in progress`, "info", 6000, {
      label: "Make its branch",
      run: () => makeBranch(repo!, branch),
    });
  }

  async function makeBranch(repo: string, branch: string) {
    const local = localRepos.of(repo);
    try {
      if (local) await localRepos.work(local, { do: "switch", branch, create: true });
      else {
        const main = github.info(repo)?.default_branch ?? "main";
        const from = (await web.branches(repo)).find((b) => b.name === main);
        if (!from) throw new Error(`${repo} has no ${main}`);
        await web.newBranch(repo, branch, from.commit.sha);
      }
      notify.show(local ? `On ${branch} now` : `Created ${branch} on GitHub`);
    } catch (error) {
      notify.show(String(error), "error", 6000);
    }
  }

  async function add() {
    const text = draft.trim();
    if (!text || !project) return;
    const { key } = project;
    const taken = key ? takenIds(key, noteIndex.notes) : [];
    draft = "";
    await changeNote(home, (content) => addProjectTask(content, text, key, taken));
  }

  // Dragging follows the pointer itself: the browser's own dragging doesn't work in every
  // desktop's web view.
  let held = $state<{
    task: ProjectTask;
    x: number;
    y: number;
    dx: number;
    dy: number;
    width: number;
    moved: boolean;
  } | null>(null);
  const dragging = $derived(held?.moved ? held : null);
  let over = $state<string | null>(null);
  let dropped = false;

  function grab(event: PointerEvent & { currentTarget: HTMLElement }, task: ProjectTask) {
    if (event.button !== 0 || (event.target as Element).closest(".pr")) return;
    const box = event.currentTarget.getBoundingClientRect();
    dropped = false;
    held = {
      task,
      x: event.clientX,
      y: event.clientY,
      dx: event.clientX - box.left,
      dy: event.clientY - box.top,
      width: box.width,
      moved: false,
    };
  }

  function drag(event: PointerEvent) {
    if (!held) return;
    const { clientX: x, clientY: y } = event;
    if (!held.moved && Math.hypot(x - held.x, y - held.y) < 5) return;
    held = { ...held, x, y, moved: true };
    const column = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-mark]");
    over = column?.dataset.mark ?? null;
  }

  function drop() {
    const { task, moved } = held ?? {};
    const mark = over;
    held = null;
    over = null;
    if (!moved || !task) return;
    dropped = true;
    if (mark !== null) void move(task, mark);
  }

  // A card that changes column flies to its new place instead of blinking there.
  const [send, receive] = crossfade({ duration: 320, easing: ease });

  const synced = $derived(
    github.busy
      ? "Reading GitHub"
      : github.cache.synced
        ? `GitHub read at ${new Date(github.cache.synced).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`
        : "",
  );

  function menu(event: MouseEvent) {
    contextMenu.show(event, [
      { label: "Edit as text", icon: "pencil", run: () => app.open(home, 0) },
      {
        label: "Cancelled tasks",
        icon: showCancelled ? "square-check" : "square",
        run: () => (showCancelled = !showCancelled),
      },
      ...(project?.repo
        ? [
            { label: "Read GitHub now", icon: "refresh-cw", run: () => github.sync() },
            {
              label: "Open its repository",
              icon: "git-branch",
              run: () => repoPage.open(project!.repo!),
            },
          ]
        : []),
    ]);
  }

  const STATUS: Record<string, string> = {
    open: "Open",
    draft: "Draft",
    merged: "Merged",
    closed: "Closed",
  };
</script>

<svelte:window
  onpointermove={drag}
  onpointerup={drop}
  onpointercancel={() => ((held = null), (over = null))}
  onkeydowncapture={(e) => {
    if (e.key === "Escape" && dragging) ((held = null), (over = null), e.stopPropagation());
  }}
/>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="view board" class:grabbing={dragging} oncontextmenu={menu}>
  {#if !project}
    <p class="muted">This note isn't a project any more.</p>
  {:else}
    <header class="view-head">
      <div>
        <h1>{project.name}</h1>
        <p>
          {[
            project.repo,
            project.repo && !github.status?.signedIn
              ? "sign in to GitHub in Settings to follow its pull requests"
              : checking
                ? "Checking GitHub"
                : synced,
          ]
            .filter(Boolean)
            .join(" · ") || `${tasks.length} tasks`}
        </p>
      </div>
      <button class="ghost" onclick={() => app.open(path)}>
        <LucideIcon name="rocket" /> Overview
      </button>
    </header>

    <div class="columns">
      {#each columns.filter((c) => c.mark !== CANCELLED.mark || showCancelled) as column, i (column.mark)}
        {@const list = byMark.get(column.mark) ?? []}
        <section
          class:over={over === column.mark && dragging?.task.mark !== column.mark}
          role="list"
          data-mark={column.mark}
        >
          <h3>{column.label} <span class="muted">{list.length || ""}</span></h3>
          {#each list as task (task.id ?? task.path + task.line)}
            {@const link = task.id ? github.links.get(task.id) : undefined}
            {@const at = task.id ?? task.path + task.line}
            <article
              role="listitem"
              class:dragging={dragging?.task === task}
              onpointerdown={(e) => grab(e, task)}
              oncontextmenu={(e) =>
                contextMenu.show(
                  e,
                  taskMenu(task, (mark) => move(task, mark)),
                )}
              animate:flip={{ duration: 240 }}
              in:receive={{ key: at }}
              out:send={{ key: at }}
            >
              <button class="title" onclick={() => !dropped && app.open(task.path, task.line)}>
                {plainLinks(task.title)}
              </button>
              <div class="meta">
                {#if task.id}<span>{task.id}</span>{/if}
                {#if task.due}<span>{dayLabel(task.due)}</span>{/if}
                {#if task.priority !== 2}<span>{priorityLabel(task.priority)}</span>{/if}
                {#each link?.pulls ?? [] as pull (pull.number)}
                  <button
                    class="link pr is-{pull.status}"
                    title="{pull.title} ({STATUS[pull.status]})"
                    onclick={() => repoPage.open(project!.repo!, "pulls", pull.number)}
                  >
                    <LucideIcon
                      name={pull.status === "merged" ? "git-merge" : "git-pull-request"}
                      size={14}
                    />
                    #{pull.number}
                  </button>
                {/each}
                {#if link?.commits.length}
                  <span
                    class="commits"
                    title={link.commits.map((c) => c.message.split("\n")[0]).join("\n")}
                  >
                    <LucideIcon name="git-commit-horizontal" size={14} />
                    {link.commits.length}
                  </span>
                {/if}
              </div>
            </article>
          {/each}
          {#if i === 0}
            <input
              bind:value={draft}
              placeholder="Add a task"
              aria-label="Add a task"
              onkeydown={(e) => e.key === "Enter" && void add()}
            />
          {/if}
        </section>
      {/each}
    </div>
  {/if}
</div>

{#if dragging}
  <div
    class="flying"
    style:width="{dragging.width}px"
    style:transform="translate({dragging.x - dragging.dx}px, {dragging.y - dragging.dy}px)
    rotate(1.5deg)"
  >
    {plainLinks(dragging.task.title)}
  </div>
{/if}

{#if asking}
  {@const { task, mark, need } = asking}
  <MoveTask
    {task}
    {mark}
    {need}
    onlink={(number) => writePull(task, number)}
    onmove={finishMove}
    onclose={() => (asking = null)}
  />
{/if}

<style>
  .grabbing {
    cursor: grabbing;
    user-select: none;
  }
  .flying {
    position: fixed;
    z-index: 20;
    top: 0;
    left: 0;
    padding: 12px;
    border-radius: 12px;
    background: var(--panel);
    box-shadow: var(--lift);
    pointer-events: none;
  }
  .board {
    display: flex;
    flex-direction: column;
    padding-bottom: 16px;
  }
  .view-head {
    flex: none;
  }
  .columns {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(232px, 1fr);
    gap: 8px;
    margin: 0 -8px;
    overflow-x: auto;
  }
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    padding: 8px;
    overflow-y: auto;
    border-radius: var(--radius);
    transition: background-color var(--quick);
  }
  section.over {
    background: var(--accent-bg);
  }
  h3 {
    padding: 0 4px 4px;
  }
  article {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px;
    border-radius: 12px;
    background: var(--panel);
    box-shadow: 0 0 0 1px var(--line);
    cursor: grab;
    touch-action: none;
    user-select: none;
    transition:
      box-shadow var(--quick),
      opacity var(--quick),
      transform var(--quick);
  }
  article:hover {
    box-shadow: var(--lift);
    transform: translateY(-1px);
  }
  article.dragging {
    opacity: 0.4;
  }
  .title {
    display: block;
    min-height: 0;
    padding: 0;
    background: none;
    text-align: left;
    cursor: inherit;
  }
  .title:hover:not(:disabled) {
    background: none;
  }
  .title:active:not(:disabled) {
    transform: none;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    font-size: 13px;
    color: var(--muted);
  }
  .meta:empty {
    display: none;
  }
  .pr,
  .commits {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .pr.is-open {
    color: var(--good);
  }
  .pr.is-draft {
    color: var(--muted);
  }
  .pr.is-closed {
    color: var(--danger);
  }
  input {
    flex: none;
    height: 40px;
    padding: 0 12px;
    border-radius: 12px;
    background: transparent;
  }
  input:hover {
    background: var(--panel-2);
  }
</style>
