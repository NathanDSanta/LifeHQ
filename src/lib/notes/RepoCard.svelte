<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { openExternal } from "../app/external";
  import { workspace } from "../workspace/workspace.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { github } from "../github/githubStore.svelte";
  import { pullStatus } from "../projects/automate";
  import { mentions, readProjects } from "../projects/projects";
  import { parseNote } from "../vault/frontmatter";

  /** The top of a repository's note: its details (kept up to date) and what's happening. */
  let { content }: { path: string; content: string } = $props();

  const fields = $derived(parseNote(content).fields);
  const repo = $derived(fields.repo ?? "");
  const known = $derived(github.activity(repo));
  const projects = $derived(
    readProjects(noteIndex.notes).filter((p) => p.repo?.toLowerCase() === repo.toLowerCase()),
  );
  const keys = $derived(projects.flatMap((p) => (p.key ? [p.key] : [])));
  const open = $derived((known?.pulls ?? []).filter((p) => p.state === "open"));
  const merged = $derived((known?.pulls ?? []).filter((p) => p.merged_at).slice(0, 3));
  const commits = $derived((known?.commits ?? []).slice(0, 5));
  const STATUS = { open: "Open", draft: "Draft", merged: "Merged", closed: "Closed" };

  function ids(text: string): string[] {
    return mentions(text, keys);
  }

  function when(iso: string): string {
    return iso
      ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })
      : "";
  }
</script>

<header class="repo">
  <div class="crumbs"><LucideIcon name="git-branch" size={12} /> GitHub</div>
  <h1>{repo.split("/")[1] ?? repo}</h1>
  <button class="link" onclick={() => openExternal(fields.url || `https://github.com/${repo}`)}>
    {repo}
  </button>
  {#if fields.description}<p class="description">{fields.description}</p>{/if}
  <div class="chips">
    {#if fields.language}<span class="chip">{fields.language}</span>{/if}
    <span class="chip"><LucideIcon name="star" size={11} /> {fields.stars ?? 0}</span>
    {#if fields.visibility}<span class="chip">{fields.visibility}</span>{/if}
    {#if fields.branch}<span class="chip">
        <LucideIcon name="git-branch" size={11} />
        {fields.branch}
      </span>{/if}
    {#if fields.release}<span class="chip">
        <LucideIcon name="tag" size={11} />
        {fields.release}
      </span>{/if}
    {#if fields.pushed}<span class="chip">pushed {fields.pushed}</span>{/if}
    {#each (fields.topics ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean) as topic (topic)}
      <span class="chip topic">{topic}</span>
    {/each}
  </div>

  <div class="sections">
    <section>
      <h2>Projects</h2>
      {#each projects as project (project.path)}
        <div class="row">
          <button class="link strong" onclick={() => app.open(project.path)}>{project.name}</button>
          <button
            class="ghost small"
            onclick={() => workspace.open({ kind: "project", path: project.path })}
          >
            <LucideIcon name="kanban" size={13} /> Board
          </button>
        </div>
      {:else}
        <p class="muted">No project follows it yet: pick it on a project's note.</p>
      {/each}
    </section>

    <section>
      <h2>Pull requests</h2>
      {#if !known}
        <p class="muted">Read once a project follows this repository.</p>
      {/if}
      {#each [...open, ...merged] as pull (pull.number)}
        {@const status = pullStatus({
          state: pull.state,
          draft: pull.draft,
          mergedAt: pull.merged_at,
        })}
        <button class="item" onclick={() => openExternal(pull.url)}>
          <span class="state {status}">#{pull.number} {STATUS[status]}</span>
          <span class="title">{pull.title}</span>
          {#each ids(`${pull.title} ${pull.body} ${pull.branch}`) as id (id)}<span class="id">
              {id}
            </span>{/each}
        </button>
      {:else}
        {#if known}<p class="muted">No open pull requests.</p>{/if}
      {/each}
    </section>

    {#if commits.length}
      <section>
        <h2>Recent commits</h2>
        {#each commits as commit (commit.sha)}
          <button class="item" onclick={() => commit.url && openExternal(commit.url)}>
            <span class="sha">{commit.sha.slice(0, 7)}</span>
            <span class="title">{commit.message.split("\n")[0]}</span>
            <span class="muted">{when(commit.date)}</span>
          </button>
        {/each}
      </section>
    {/if}
  </div>
</header>

<style>
  .repo {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    padding: 1rem 0 1.25rem;
    border-bottom: 1px solid var(--line);
    margin-bottom: 0.75rem;
  }
  .crumbs {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.8rem;
    color: var(--muted);
  }
  h1 {
    margin: 0;
    font-size: 1.9rem;
  }
  h2 {
    margin: 0 0 0.4rem;
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
  }
  .description {
    margin: 0.2rem 0;
    max-width: 44rem;
    line-height: 1.45;
  }
  .link {
    align-self: flex-start;
    padding: 0;
    border: 0;
    background: none;
    color: var(--muted);
    font-size: 0.88rem;
  }
  .link:hover {
    color: var(--accent);
  }
  .link.strong {
    color: var(--text);
    font-weight: 500;
    font-size: 0.92rem;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    background: var(--panel-2);
    font-size: 0.78rem;
    color: var(--muted);
  }
  .chip.topic {
    color: var(--accent);
  }
  .sections {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    gap: 1rem 2rem;
    margin-top: 0.6rem;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .small {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.2rem 0.5rem;
    font-size: 0.82rem;
  }
  .item {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    width: 100%;
    padding: 0.25rem 0;
    border: 0;
    background: none;
    color: var(--text);
    text-align: left;
    font-size: 0.88rem;
  }
  .item:hover .title {
    color: var(--accent);
  }
  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .state {
    flex: none;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .state.open {
    color: oklch(var(--folder-l) var(--folder-c) 150);
  }
  .state.merged {
    color: var(--accent);
  }
  .state.closed {
    color: var(--danger);
  }
  .id {
    flex: none;
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--accent);
  }
  .sha {
    flex: none;
    font-family: var(--mono, monospace);
    font-size: 0.78rem;
    color: var(--muted);
  }
  .muted {
    color: var(--muted);
    font-size: 0.86rem;
    margin: 0;
  }
</style>
