<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { openExternal } from "../app/external";
  import { saveAll } from "../editor/editors";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { github } from "../github/githubStore.svelte";
  import { priorityLabel } from "../planner/items";
  import {
    addProjectTask,
    projectTasks,
    readProjects,
    type ProjectTask,
  } from "../projects/projects";
  import { CANCELLED } from "../projects/states";
  import { setTaskMark } from "../vault/tasks";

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
  let dragging = $state<ProjectTask | null>(null);
  let over = $state<string | null>(null);
  let draft = $state("");
  let showCancelled = $state(false);

  async function move(task: ProjectTask, mark: string) {
    if (!app.vault || task.mark === mark) return;
    await saveAll();
    const content = await app.vault.read(task.path);
    await app.vault.save(task.path, setTaskMark(content, task.line, mark));
    await noteIndex.reload();
    app.changed();
  }

  async function add() {
    const text = draft.trim();
    if (!text || !project || !app.vault) return;
    await saveAll();
    const content = await app.vault.read(project.path);
    await app.vault.save(project.path, addProjectTask(content, text, project.key));
    await noteIndex.reload();
    app.changed();
    draft = "";
  }

  function drop(mark: string) {
    if (dragging) void move(dragging, mark);
    dragging = null;
    over = null;
  }

  const STATUS: Record<string, string> = {
    open: "Open",
    draft: "Draft",
    merged: "Merged",
    closed: "Closed",
  };
</script>

<div class="board-page">
  {#if !project}
    <p class="muted empty">This note isn't a project any more.</p>
  {:else}
    <header>
      <div class="title">
        <h1>{project.name}</h1>
        {#if project.repo}
          <button class="link" onclick={() => openExternal(`https://github.com/${project.repo}`)}>
            <LucideIcon name="git-branch" size={13} />
            {project.repo}
          </button>
        {/if}
      </div>
      <span class="spacer"></span>
      {#if project.repo && !github.status?.signedIn}
        <span class="muted small">
          Sign in to GitHub (Settings → GitHub) to move tasks from pull requests.
        </span>
      {:else if project.repo}
        <span class="muted small">
          {github.busy
            ? "Reading GitHub…"
            : github.cache.synced
              ? `GitHub read ${new Date(github.cache.synced).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`
              : ""}
        </span>
        <button
          class="icon"
          title="Read GitHub now"
          disabled={github.busy}
          onclick={() => github.sync()}
        >
          <LucideIcon name="refresh-cw" size={14} />
        </button>
      {/if}
      <button onclick={() => app.open(project!.path)}>
        <LucideIcon name="file-text" size={14} /> Note
      </button>
      <button class="ghost" onclick={() => (showCancelled = !showCancelled)}>
        {showCancelled ? "Hide" : "Show"} cancelled ({byMark.get(CANCELLED.mark)?.length ?? 0})
      </button>
    </header>

    <div class="columns">
      {#each columns.filter((c) => c.mark !== CANCELLED.mark || showCancelled) as column, i (column.mark)}
        {@const list = byMark.get(column.mark) ?? []}
        <section
          class="column"
          class:over={over === column.mark}
          role="list"
          ondragover={(e) => (e.preventDefault(), (over = column.mark))}
          ondragleave={() => (over = over === column.mark ? null : over)}
          ondrop={(e) => (e.preventDefault(), drop(column.mark))}
        >
          <h2>{column.label} <span class="count">{list.length}</span></h2>
          {#if i === 0}
            <input
              class="add"
              bind:value={draft}
              placeholder={project.key ? `New task (gets ${project.key}-…)` : "New task"}
              onkeydown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") void add();
              }}
            />
          {/if}
          {#each list as task (task.path + task.line)}
            {@const link = task.id ? github.links.get(task.id) : undefined}
            <article
              class="card"
              role="listitem"
              draggable="true"
              ondragstart={() => (dragging = task)}
              ondragend={() => ((dragging = null), (over = null))}
            >
              <button class="open" onclick={() => app.open(task.path, task.line)}>
                {#if task.id}<span class="id">{task.id}</span>{/if}
                <span class="text">
                  {task.title.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || a)}
                </span>
              </button>
              <div class="meta">
                {#if task.due}<span class="chip">
                    <LucideIcon name="calendar" size={11} />
                    {task.due}
                  </span>{/if}
                {#if task.priority !== 2}<span class="chip">
                    {priorityLabel(task.priority)}
                  </span>{/if}
                {#each link?.pulls ?? [] as pull (pull.number)}
                  <button
                    class="chip pr is-{pull.status}"
                    title={pull.title}
                    onclick={() => openExternal(pull.url)}
                  >
                    <LucideIcon name="git-pull-request" size={11} /> #{pull.number}
                    {STATUS[pull.status]}
                  </button>
                {/each}
                {#if link?.commits.length}
                  <span
                    class="chip"
                    title={link.commits.map((c) => c.message.split("\n")[0]).join("\n")}
                  >
                    <LucideIcon name="git-commit-horizontal" size={11} />
                    {link.commits.length}
                  </span>
                {/if}
                {#if task.path !== project.path}<span class="chip muted">
                    in {task.path.split("/").pop()?.replace(/\.md$/, "")}
                  </span>{/if}
              </div>
            </article>
          {:else}
            <p class="muted small none">Nothing here.</p>
          {/each}
        </section>
      {/each}
    </div>
    {#if !project.key}
      <p class="muted small">
        Give the project a key (like <code>LIF</code>) on its note, and its tasks get ids that
        commits and pull requests can name.
      </p>
    {/if}
  {/if}
</div>

<style>
  .board-page {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
    height: 100%;
    min-height: 0;
    padding: 1rem 1.25rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  .title {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
  }
  h1 {
    margin: 0;
    font-size: 1.4rem;
  }
  header button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .icon {
    padding: 0.3rem 0.45rem;
  }
  .spacer {
    flex: 1;
  }
  .muted {
    color: var(--muted);
  }
  .small {
    font-size: 0.84rem;
  }
  .empty {
    padding: 3rem;
    text-align: center;
  }
  .link {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--muted);
    font-size: 0.88rem;
  }
  .link:hover {
    color: var(--accent);
  }
  .columns {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(15rem, 1fr);
    gap: 0.8rem;
    overflow-x: auto;
  }
  .column {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-height: 0;
    overflow-y: auto;
    padding: 0.7rem;
    border-radius: var(--radius);
    background: var(--panel);
    border: 1px solid var(--line);
    transition: border-color var(--quick);
  }
  .column.over {
    border-color: var(--accent);
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0 0 0.2rem;
    font-size: 0.82rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
  }
  .count {
    padding: 0 0.4rem;
    border-radius: 999px;
    background: var(--panel-2);
    font-size: 0.75rem;
  }
  .add {
    width: 100%;
  }
  .card {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.6rem 0.7rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--bg);
    cursor: grab;
  }
  .card:active {
    cursor: grabbing;
  }
  .open {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    text-align: left;
  }
  .id {
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--accent);
    letter-spacing: 0.02em;
  }
  .text {
    font-size: 0.92rem;
    line-height: 1.35;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.1rem 0.45rem;
    border: 0;
    border-radius: 999px;
    background: var(--panel-2);
    font-size: 0.74rem;
    color: var(--muted);
  }
  .pr.is-open {
    color: oklch(var(--folder-l) var(--folder-c) 150);
  }
  .pr.is-draft {
    color: var(--muted);
  }
  .pr.is-merged {
    color: var(--accent);
  }
  .pr.is-closed {
    color: var(--danger);
  }
  .none {
    margin: 0.2rem 0;
  }
</style>
