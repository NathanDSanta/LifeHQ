<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { openExternal } from "../app/external";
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
  let dragging = $state<ProjectTask | null>(null);
  let over = $state<string | null>(null);
  let draft = $state("");
  let showCancelled = $state(false);

  function move(task: ProjectTask, mark: string) {
    if (task.mark !== mark) void markTask(task, mark);
  }

  async function add() {
    const text = draft.trim();
    if (!text || !project) return;
    const { path: note, key } = project;
    draft = "";
    await changeNote(note, (content) => addProjectTask(content, text, key));
  }

  function drop(mark: string) {
    if (dragging) move(dragging, mark);
    dragging = null;
    over = null;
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
      { label: "Open its note", icon: "file-text", run: () => app.open(path) },
      {
        label: "Cancelled tasks",
        icon: showCancelled ? "square-check" : "square",
        run: () => (showCancelled = !showCancelled),
      },
      ...(project?.repo
        ? [
            { label: "Read GitHub now", icon: "refresh-cw", run: () => github.sync() },
            {
              label: "Open on GitHub",
              icon: "external-link",
              run: () => openExternal(`https://github.com/${project!.repo}`),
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

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="view board" oncontextmenu={menu}>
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
              : synced,
          ]
            .filter(Boolean)
            .join(" · ") || `${tasks.length} tasks`}
        </p>
      </div>
      <button class="ghost" onclick={() => app.open(path)}>
        <LucideIcon name="file-text" /> Note
      </button>
    </header>

    <div class="columns">
      {#each columns.filter((c) => c.mark !== CANCELLED.mark || showCancelled) as column, i (column.mark)}
        {@const list = byMark.get(column.mark) ?? []}
        <section
          class:over={over === column.mark && dragging?.mark !== column.mark}
          role="list"
          ondragover={(e) => (e.preventDefault(), (over = column.mark))}
          ondragleave={(e) =>
            !e.currentTarget.contains(e.relatedTarget as Node) &&
            over === column.mark &&
            (over = null)}
          ondrop={(e) => (e.preventDefault(), drop(column.mark))}
        >
          <h3>{column.label} <span class="muted">{list.length || ""}</span></h3>
          {#each list as task (task.id ?? task.path + task.line)}
            {@const link = task.id ? github.links.get(task.id) : undefined}
            {@const at = task.id ?? task.path + task.line}
            <article
              role="listitem"
              draggable="true"
              class:dragging={dragging === task}
              ondragstart={() => (dragging = task)}
              ondragend={() => ((dragging = null), (over = null))}
              oncontextmenu={(e) => contextMenu.show(e, taskMenu(task))}
              animate:flip={{ duration: 240 }}
              in:receive={{ key: at }}
              out:send={{ key: at }}
            >
              <button class="title" onclick={() => app.open(task.path, task.line)}>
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
                    onclick={() => openExternal(pull.url)}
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

<style>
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
