<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { openExternal } from "../app/external";
  import { notify } from "../cmdline/notify.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { github } from "../github/githubStore.svelte";
  import { projectTasks, readProjects } from "../projects/projects";
  import { formatDuration, parseDuration } from "../vault/duration";
  import { parseNote } from "../vault/frontmatter";
  import { saveField } from "./contactStore";

  /**
   * The top of a project's note: its key (for task ids), the GitHub repository it follows,
   * its time each week for the planner, and how many tasks are in each state.
   */
  let { path, content }: { path: string; content: string } = $props();

  const fields = $derived(parseNote(content).fields);
  const project = $derived(readProjects([{ path, content }])[0]);
  const tasks = $derived(project ? projectTasks(project, noteIndex.notes) : []);
  const counts = $derived(
    app.settings.github.states.map((s) => ({
      ...s,
      count: tasks.filter((t) => t.mark === s.mark || (s.mark === "x" && t.mark === "X")).length,
    })),
  );
  const repos = $derived(github.repos.map((r) => r.full_name));

  function stop(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key === "Enter") (event.currentTarget as HTMLElement).blur();
  }

  function setKey(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const key = input.value.trim().toUpperCase();
    if (key && !/^[A-Z][A-Z0-9]{1,9}$/.test(key)) {
      input.value = fields.key ?? "";
      return notify.show("A key is 2 to 10 letters or digits, starting with a letter: LIF", "warn");
    }
    void saveField(path, "key", key);
  }

  function setWeekly(event: Event) {
    const value = (event.currentTarget as HTMLInputElement).value.trim();
    if (value && !parseDuration(value)) return notify.show("Write it like 3h or 90m", "warn");
    void saveField(path, "weekly", value);
  }
</script>

<section class="project">
  <dl>
    <dt><label for="{path}-key">Key</label></dt>
    <dd>
      <input
        id="{path}-key"
        class="key"
        value={fields.key ?? ""}
        placeholder="LIF"
        maxlength="10"
        onkeydown={stop}
        onchange={setKey}
      />
    </dd>
    <dt><label for="{path}-repo">GitHub</label></dt>
    <dd>
      {#if repos.length}
        <select
          id="{path}-repo"
          value={project?.repo ?? ""}
          onchange={(e) => saveField(path, "repo", (e.currentTarget as HTMLSelectElement).value)}
        >
          <option value="">No repository</option>
          {#each repos as repo (repo)}<option value={repo}>{repo}</option>{/each}
          {#if project?.repo && !repos.includes(project.repo)}<option value={project.repo}>
              {project.repo}
            </option>{/if}
        </select>
      {:else}
        <input
          id="{path}-repo"
          value={fields.repo ?? ""}
          placeholder="owner/name"
          onkeydown={stop}
          onchange={(e) => saveField(path, "repo", (e.currentTarget as HTMLInputElement).value)}
        />
      {/if}
    </dd>
    <dt><label for="{path}-status">Status</label></dt>
    <dd>
      <select
        id="{path}-status"
        value={project?.status ?? "active"}
        onchange={(e) => saveField(path, "status", (e.currentTarget as HTMLSelectElement).value)}
      >
        <option value="active">Active</option>
        <option value="paused">Paused</option>
        <option value="done">Done</option>
        <option value="archived">Archived</option>
      </select>
    </dd>
    <dt><label for="{path}-weekly">Each week</label></dt>
    <dd>
      <input
        id="{path}-weekly"
        value={fields.weekly ? formatDuration(parseDuration(fields.weekly) ?? 0) : ""}
        placeholder="Time for the planner: 3h"
        onkeydown={stop}
        onchange={setWeekly}
      />
    </dd>
  </dl>
  <div class="side">
    <div class="counts">
      {#each counts as state (state.mark)}
        <span class="count"><b>{state.count}</b> {state.label}</span>
      {/each}
    </div>
    <div class="actions">
      <button class="primary" onclick={() => workspace.open({ kind: "project", path })}>
        <LucideIcon name="kanban" size={14} /> Board
      </button>
      {#if project?.repo}
        <button onclick={() => openExternal(`https://github.com/${project!.repo}`)}>
          <LucideIcon name="git-branch" size={14} /> Repository
        </button>
        {#if github.notePath(project.repo)}
          <button class="ghost" onclick={() => app.open(github.notePath(project!.repo!)!)}>
            Its note
          </button>
        {/if}
      {/if}
    </div>
    {#if project?.key}
      <p class="hint">
        Name a task in a commit, branch or pull request (<code>{project.key}-3</code>), or write
        <code>#42</code> on the task, and it moves with the pull request.
      </p>
    {/if}
  </div>
</section>

<style>
  .project {
    display: grid;
    grid-template-columns: minmax(16rem, 26rem) 1fr;
    gap: 1rem 2rem;
    margin: 0.8rem 0 0.4rem;
    padding: 0.9rem 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.3rem 0.9rem;
    align-items: center;
    margin: 0;
  }
  dt {
    font-size: 0.8rem;
    color: var(--muted);
  }
  dd {
    margin: 0;
  }
  dd input,
  dd select {
    width: 100%;
    padding: 0.3rem 0.5rem;
  }
  .key {
    text-transform: uppercase;
    font-weight: 600;
    letter-spacing: 0.04em;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  .counts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 1rem;
    font-size: 0.86rem;
    color: var(--muted);
  }
  .count b {
    color: var(--text);
    margin-right: 0.15rem;
  }
  .actions {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
  .actions button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .hint {
    margin: 0;
    font-size: 0.82rem;
    color: var(--muted);
    line-height: 1.45;
  }
  @container (max-width: 40rem) {
    .project {
      grid-template-columns: 1fr;
    }
  }
</style>
