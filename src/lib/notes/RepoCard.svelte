<script lang="ts">
  import { noteIndex } from "../app/noteIndex.svelte";
  import { openExternal } from "../app/external";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { github } from "../github/githubStore.svelte";
  import { repoPage } from "../github/page.svelte";
  import { openBoard } from "../projects/open";
  import { pullStatus } from "../projects/automate";
  import { mentions, readProjects } from "../projects/projects";
  import { parseNote } from "../vault/frontmatter";

  /** A repository: its details, kept up to date, and what's happening in it. */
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

{#if fields.description}<p>{fields.description}</p>{/if}
<p class="muted small">
  {[fields.visibility, fields.branch, fields.topics].filter(Boolean).join(" · ")}
</p>

{#if projects.length}
  <h3>Followed by</h3>
  {#each projects as project (project.path)}
    <button class="ghost item" onclick={() => openBoard(project.path)}>
      <LucideIcon name="kanban" />
      <span class="title">{project.name}</span>
    </button>
  {/each}
{:else}
  <p class="muted small">Pick this repository on a project to follow its pull requests.</p>
{/if}

{#if known}
  <h3>Pull requests</h3>
  {#each [...open, ...merged] as pull (pull.number)}
    {@const status = pullStatus({ state: pull.state, draft: pull.draft, mergedAt: pull.merged_at })}
    <button
      class="ghost item"
      title={STATUS[status]}
      onclick={() => repoPage.open(repo, "pulls", pull.number)}
    >
      <span class={status}>
        <LucideIcon name={status === "merged" ? "git-merge" : "git-pull-request"} />
      </span>
      <span class="title">{pull.title}</span>
      <span class="muted">
        {ids(`${pull.title} ${pull.body} ${pull.branch}`).join(" ") || `#${pull.number}`}
      </span>
    </button>
  {:else}
    <p class="muted small">None open.</p>
  {/each}
{/if}

{#if commits.length}
  <h3>Latest commits</h3>
  {#each commits as commit (commit.sha)}
    <button class="ghost item" onclick={() => repoPage.open(repo, "commits", commit.sha)}>
      <LucideIcon name="git-commit-horizontal" />
      <span class="title">{commit.message.split("\n")[0]}</span>
      <span class="muted">{when(commit.date)}</span>
    </button>
  {/each}
{/if}
<div class="actions out">
  <button class="ghost" onclick={() => repoPage.open(repo)}>
    <LucideIcon name="git-branch" /> Manage it
  </button>
  <button class="ghost" onclick={() => openExternal(fields.url || `https://github.com/${repo}`)}>
    <LucideIcon name="external-link" /> Open on GitHub
  </button>
</div>

<style>
  p + p {
    margin-top: 4px;
  }
  h3 {
    margin-top: 16px;
  }
  .item {
    display: flex;
    width: calc(100% + 16px);
    margin: 0 -8px;
    padding: 0 8px;
    justify-content: flex-start;
    font-size: 13px;
  }
  .item > span {
    display: inline-flex;
    flex: none;
  }
  .item .title {
    display: block;
    flex: 1;
    min-width: 0;
    text-align: left;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .open {
    color: var(--good);
  }
  .merged {
    color: var(--accent);
  }
  .closed {
    color: var(--danger);
  }
  .out {
    margin-top: 12px;
  }
</style>
