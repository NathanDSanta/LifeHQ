<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { openExternal } from "../app/external";
  import { notify } from "../ui/notify.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { github } from "../github/githubStore.svelte";
  import { projectTasks, readProjects } from "../projects/projects";
  import { formatDuration, parseDuration } from "../vault/duration";
  import { parseNote } from "../vault/frontmatter";
  import { saveField } from "./contactStore";

  /** A project's key, the repository it follows, and its weekly time for the planner. */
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

<dl class="props">
  <dt><label for="pr-status">Status</label></dt>
  <dd>
    <select
      id="pr-status"
      value={project?.status ?? "active"}
      onchange={(e) => saveField(path, "status", e.currentTarget.value)}
    >
      <option value="active">Active</option>
      <option value="paused">Paused</option>
      <option value="done">Done</option>
      <option value="archived">Archived</option>
    </select>
  </dd>
  <dt><label for="pr-weekly">Each week</label></dt>
  <dd>
    <input
      id="pr-weekly"
      value={fields.weekly ? formatDuration(parseDuration(fields.weekly) ?? 0) : ""}
      placeholder="Time for it: 3h"
      onchange={setWeekly}
    />
  </dd>
  <dt><label for="pr-repo">GitHub</label></dt>
  <dd>
    {#if repos.length}
      <select
        id="pr-repo"
        value={project?.repo ?? ""}
        onchange={(e) => saveField(path, "repo", e.currentTarget.value)}
      >
        <option value="">No repository</option>
        {#each repos as repo (repo)}<option value={repo}>{repo}</option>{/each}
        {#if project?.repo && !repos.includes(project.repo)}
          <option value={project.repo}>{project.repo}</option>
        {/if}
      </select>
    {:else}
      <input
        id="pr-repo"
        value={fields.repo ?? ""}
        placeholder="owner/name"
        onchange={(e) => saveField(path, "repo", e.currentTarget.value)}
      />
    {/if}
  </dd>
  <dt><label for="pr-key">Task key</label></dt>
  <dd>
    <input
      id="pr-key"
      value={fields.key ?? ""}
      placeholder="LIF"
      maxlength="10"
      onchange={setKey}
    />
  </dd>
</dl>
<p class="muted small">
  {counts.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(" · ")}
</p>
{#if project?.key && project.repo}
  <p class="muted small">
    Write <code>{project.key}-3</code> in a commit, branch or pull request, or <code>#42</code> on the
    task, and the task moves by itself.
  </p>
{/if}
{#if project?.repo}
  {@const repo = project.repo}
  <div class="actions">
    <button class="ghost" onclick={() => openExternal(`https://github.com/${repo}`)}>
      <LucideIcon name="external-link" /> GitHub
    </button>
    {#if github.notePath(repo)}
      <button class="ghost" onclick={() => app.open(github.notePath(repo)!)}>
        <LucideIcon name="git-branch" /> Its note
      </button>
    {/if}
  </div>
{/if}

<style>
  p,
  .actions {
    margin-top: 12px;
  }
</style>
