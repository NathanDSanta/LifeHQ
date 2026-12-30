<script lang="ts">
  import Reading from "../../ui/Reading.svelte";
  import { fade } from "svelte/transition";
  import { app } from "../../app/state.svelte";
  import { openExternal } from "../../app/external";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { github } from "../../github/githubStore.svelte";
  import Html from "../../github/Html.svelte";
  import NewPull from "../../github/NewPull.svelte";
  import { repoPage, SECTIONS } from "../../github/page.svelte";
  import { ago, web } from "../../github/web";
  import { readProjects } from "../../projects/projects";
  import { describeRepo } from "../../repos/repos";
  import { repoMenu } from "../../repos/repoMenu";
  import { localRepos } from "../../repos/repoStore.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import { contextMenu, type MenuEntry } from "../../ui/menu.svelte";
  import { notify } from "../../ui/notify.svelte";
  import Sheet from "../../ui/Sheet.svelte";
  import Branches from "./Branches.svelte";
  import Changes from "./Changes.svelte";
  import Commits from "./Commits.svelte";
  import Releases from "./Releases.svelte";
  import Talks from "./Talks.svelte";

  /** One repository: everything on GitHub about it, and its clone on this computer. */
  let { repo }: { repo: string } = $props();

  const info = $derived(github.info(repo));
  const local = $derived(localRepos.of(repo));
  const main = $derived(info?.default_branch ?? "main");
  const project = $derived(
    readProjects(noteIndex.notes).find((p) => p.repo?.toLowerCase() === repo.toLowerCase()),
  );
  const sections = $derived(SECTIONS.filter((s) => s.id !== "changes" || local));
  // "Changes" goes away with the clone.
  const section = $derived(
    sections.some((s) => s.id === repoPage.section) ? repoPage.section : "readme",
  );
  let asking = $state<"pull" | "issue" | null>(null);
  let head = $state("");
  let issue = $state({ title: "", body: "" });
  let busy = $state(false);

  function newPull(from = "") {
    head = from;
    asking = "pull";
  }

  async function newIssue() {
    busy = true;
    try {
      const made = await web.newIssue(repo, { ...issue, title: issue.title.trim() });
      issue = { title: "", body: "" };
      asking = null;
      repoPage.show("issues", made.number);
    } catch (error) {
      notify.show(String(error), "error", 6000);
    } finally {
      busy = false;
    }
  }

  async function pull() {
    if (!local) return;
    busy = true;
    try {
      const n = await localRepos.work<number>(local, { do: "pull" });
      notify.show(n ? `Pulled ${n} ${n === 1 ? "commit" : "commits"}` : "Nothing new to pull");
    } catch (error) {
      notify.show(String(error), "error", 6000);
    } finally {
      busy = false;
    }
  }

  const localEntries = (): MenuEntry[] =>
    local
      ? repoMenu(local)
      : [
          { label: "Clone it here", icon: "download", run: () => localRepos.clone(repo) },
          {
            label: "It's already here…",
            icon: "folder-search",
            run: () => localRepos.match(repo),
          },
        ];

  function menu(event: MouseEvent & { currentTarget: HTMLElement }, below = false) {
    const note = github.notePath(repo);
    const entries: MenuEntry[] = [
      {
        label: "Open on GitHub",
        icon: "external-link",
        run: () => openExternal(info?.url || `https://github.com/${repo}`),
      },
      ...(note ? [{ label: "Open its note", icon: "file-text", run: () => app.open(note) }] : []),
      ...(project
        ? [{ label: "Open its project", icon: "rocket", run: () => app.open(project.path) }]
        : []),
      "-",
      ...localEntries(),
    ];
    if (below) contextMenu.showBelow(event.currentTarget, entries);
    else contextMenu.show(event, entries);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<header class="view-head" oncontextmenu={menu}>
  <div>
    <h1>{info?.name ?? repo.split("/")[1]}</h1>
    <p>
      {[info?.description, info?.pushed_at && `pushed ${ago(info.pushed_at)}`]
        .filter(Boolean)
        .join(" · ") || repo}
    </p>
  </div>
  {#if local?.behind}
    <button disabled={busy} onclick={pull}>
      <LucideIcon name="arrow-down" />
      {busy ? "Pulling" : `Pull ${local.behind}`}
    </button>
  {/if}
  <button
    class="ghost"
    title={local ? `${local.path}\n${describeRepo(local).long}` : "Not on this computer"}
    onclick={(e) =>
      local ? repoPage.show("changes") : contextMenu.showBelow(e.currentTarget, localEntries())}
  >
    <LucideIcon name="monitor" />
    {#if local}
      <span class:late={describeRepo(local).warn}>
        {[local.branch, describeRepo(local).short].filter(Boolean).join(", ")}
      </span>
    {:else}Not on this computer{/if}
  </button>
  <button class="ghost icon" title="More" aria-label="More" onclick={(e) => menu(e, true)}>
    <LucideIcon name="ellipsis" />
  </button>
</header>

<div class="sections" role="tablist">
  {#each sections as s (s.id)}
    <button
      class="ghost"
      role="tab"
      aria-selected={section === s.id}
      onclick={() => repoPage.show(s.id)}
    >
      {s.label}
      {#if s.id === "changes" && (local?.dirty || local?.ahead)}<i aria-label="Something to do"
        ></i>{/if}
    </button>
  {/each}
</div>

{#key section}
  <div class="section" class:wide={section !== "readme"} in:fade={{ duration: 160 }}>
    {#if section === "readme"}
      {#await github.readme(repo)}
        <Reading />
      {:then html}
        {#if html}<Html {html} base={{ repo, branch: main }} />
        {:else}<p class="muted">This repository has no README</p>{/if}
      {:catch error}
        <p class="error">{error}</p>
      {/await}
    {:else if section === "changes" && local}<Changes {local} onpull={newPull} />
    {:else if section === "commits"}<Commits {repo} {main} />
    {:else if section === "pulls"}<Talks {repo} kind="pulls" onnew={() => newPull()} />
    {:else if section === "issues"}
      <Talks {repo} kind="issues" onnew={() => (asking = "issue")} />
    {:else if section === "branches"}<Branches {repo} {main} {local} onpull={newPull} />
    {:else if section === "releases"}<Releases {repo} {main} />{/if}
  </div>
{/key}

{#if asking === "pull"}
  <Sheet label="New pull request" width={520} fit onclose={() => (asking = null)}>
    <h2 class="ask">New pull request</h2>
    <NewPull
      {repo}
      {head}
      oncancel={() => (asking = null)}
      ondone={(made) => ((asking = null), repoPage.show("pulls", made.number))}
    />
  </Sheet>
{:else if asking === "issue"}
  <Sheet label="New issue" width={520} fit onclose={() => (asking = null)}>
    <h2 class="ask">New issue</h2>
    <form onsubmit={(e) => (e.preventDefault(), void newIssue())}>
      <!-- svelte-ignore a11y_autofocus -->
      <input autofocus bind:value={issue.title} placeholder="Title" aria-label="Title" />
      <textarea bind:value={issue.body} rows="6" placeholder="What's wrong, or what's missing"
      ></textarea>
      <div class="buttons">
        <button type="button" class="ghost" onclick={() => (asking = null)}>Cancel</button>
        <button class="primary" disabled={busy || !issue.title.trim()}>Create issue</button>
      </div>
    </form>
  </Sheet>
{/if}

<style>
  .view-head {
    margin-bottom: 12px;
  }
  .late {
    color: var(--project);
  }
  .sections {
    display: flex;
    gap: 4px;
    margin: 0 0 24px -12px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .sections button {
    flex: none;
    position: relative;
    color: var(--muted);
  }
  .sections button::after {
    content: "";
    position: absolute;
    inset: auto 12px 0;
    height: 2px;
    border-radius: 1px;
    background: var(--accent);
    transform: scaleX(0);
    transition: transform var(--quick);
  }
  .sections [aria-selected="true"] {
    color: var(--text);
  }
  .sections [aria-selected="true"]::after {
    transform: none;
  }
  .sections i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }
  .section {
    container: repo / inline-size;
    max-width: 720px;
  }
  .section.wide {
    max-width: 1120px;
  }
  .ask {
    margin-bottom: 16px;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  /* Lists in every section look alike. */
  .section :global(.rows) {
    margin: 0 -12px;
    padding: 0;
    list-style: none;
  }
  .section :global(.rows button) {
    width: 100%;
    height: 36px;
    justify-content: flex-start;
    gap: 12px;
    font-size: 13px;
  }
  .section :global(.rows button:active) {
    transform: none;
  }
  .section :global(.rows .title) {
    flex: 1;
    min-width: 0;
    text-align: left;
    font-size: 14px;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .section :global(.rows .when) {
    min-width: 88px;
    text-align: right;
    white-space: nowrap;
  }
  .section :global(.back) {
    margin: -8px 0 12px -12px;
  }
  .section :global(.error) {
    color: var(--danger);
    white-space: pre-line;
  }
</style>
