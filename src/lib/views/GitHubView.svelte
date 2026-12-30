<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { openExternal } from "../app/external";
  import { github } from "../github/githubStore.svelte";
  import { repoPage } from "../github/page.svelte";
  import { ago } from "../github/web";
  import { pullStatus } from "../projects/automate";
  import { describeRepo } from "../repos/repos";
  import { repoMenu } from "../repos/repoMenu";
  import { localRepos } from "../repos/repoStore.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import RepoPage from "./github/RepoPage.svelte";

  /** Every repository at a glance, and a tab for each. */
  let { repo }: { repo?: string } = $props();

  const repos = $derived(
    [...github.repos].sort(
      (a, b) => Number(a.archived) - Number(b.archived) || b.pushed_at.localeCompare(a.pushed_at),
    ),
  );
  const rows = $derived(
    repos.map((info) => ({
      info,
      open: github.activity(info.full_name)?.pulls.filter((p) => p.state === "open"),
      release: github.activity(info.full_name)?.release,
      local: localRepos.of(info.full_name),
    })),
  );
  const pulls = $derived(
    rows
      .flatMap((r) => (r.open ?? []).map((pull) => ({ repo: r.info, pull })))
      .sort((a, b) => b.pull.updated_at.localeCompare(a.pull.updated_at)),
  );
  /** Clones here that no repository on GitHub was matched with. */
  const strays = $derived(localRepos.list.filter((l) => !l.repo || !github.info(l.repo)));
  const waiting = $derived(
    localRepos.list.filter((l) => l.dirty || l.ahead || l.behind || l.error).length,
  );

  onMount(async () => {
    // The background reads pull requests only where a project follows them.
    for (const info of repos)
      if (!info.archived && !github.activity(info.full_name)?.pulls.length)
        await github.readPulls(info.full_name).catch(() => {});
  });

  const issues = (r: (typeof rows)[number]) =>
    Math.max(0, r.info.open_issues - (r.open?.length ?? 0));

  function menu(event: MouseEvent, { info, local }: (typeof rows)[number]) {
    const name = info.full_name;
    const note = github.notePath(name);
    contextMenu.show(event, [
      {
        label: "Open in a new tab",
        icon: "plus",
        run: () => (repoPage.show("readme"), workspace.open({ kind: "github", repo: name })),
      },
      ...(note ? [{ label: "Open its note", icon: "file-text", run: () => app.open(note) }] : []),
      { label: "Open on GitHub", icon: "external-link", run: () => openExternal(info.url) },
      "-",
      ...(local
        ? repoMenu(local)
        : [
            { label: "Clone it here", icon: "download", run: () => localRepos.clone(name) },
            {
              label: "It's already here…",
              icon: "folder-search",
              run: () => localRepos.match(name),
            },
          ]),
    ]);
  }

  function strayMenu(event: MouseEvent, local: (typeof strays)[number]) {
    contextMenu.show(event, [
      {
        label: "Match with a repository…",
        icon: "link",
        run: () =>
          contextMenu.next(
            repos
              .filter((r) => !localRepos.of(r.full_name))
              .map((r) => ({
                label: r.full_name,
                run: () => localRepos.link(r.full_name, local.path),
              })),
          ),
      },
      ...repoMenu(local),
    ]);
  }

  /** Brings the chosen tab into view when there are many. */
  function reveal(node: HTMLElement, on: boolean) {
    const go = (now: boolean) =>
      now && node.scrollIntoView({ block: "nearest", inline: "nearest" });
    go(on);
    return { update: go };
  }
</script>

<div class="view">
  <div class="page">
    {#if repos.length}
      <nav aria-label="Repositories">
        <button
          class="ghost"
          aria-current={!repo ? "page" : undefined}
          onclick={() => workspace.go({ kind: "github" })}
        >
          All
        </button>
        {#each repos as r (r.full_name)}
          <button
            class="ghost"
            title={r.full_name}
            aria-current={repo === r.full_name ? "page" : undefined}
            use:reveal={repo === r.full_name}
            onclick={() => repoPage.open(r.full_name, repoPage.section)}
          >
            {r.name}
          </button>
        {/each}
      </nav>
    {/if}

    {#if repo}
      {#key repo}<RepoPage {repo} />{/key}
    {:else}
      <header class="view-head">
        <div>
          <h1>GitHub</h1>
          <p>
            {#if github.error}<span class="error">{github.error}</span>
            {:else if !github.status?.signedIn}
              <button class="link" onclick={() => ui.openSettings("github")}>
                Sign in to see your repositories
              </button>
            {:else}
              {[
                `${repos.length} ${repos.length === 1 ? "repository" : "repositories"}`,
                pulls.length &&
                  `${pulls.length} open pull ${pulls.length === 1 ? "request" : "requests"}`,
                waiting &&
                  `${waiting} local ${waiting === 1 ? "copy needs" : "copies need"} a look`,
              ]
                .filter(Boolean)
                .join(" · ")}
            {/if}
          </p>
        </div>
        <button
          class="ghost"
          disabled={github.busy || localRepos.busy}
          onclick={() => (void github.sync(), void localRepos.update())}
        >
          <span class:spin={github.busy || localRepos.busy}><LucideIcon name="refresh-cw" /></span>
          {github.busy || localRepos.busy ? "Reading" : "Read now"}
        </button>
      </header>

      {#if rows.length}
        <table>
          <thead>
            <tr>
              <th>Repository</th>
              <th class="num">Pull requests</th>
              <th class="num">Issues</th>
              <th>Release</th>
              <th>Last push</th>
              <th>On this computer</th>
            </tr>
          </thead>
          <tbody>
            {#each rows as row (row.info.full_name)}
              {@const { info, open, release, local } = row}
              <tr
                class:rest={info.archived}
                onclick={() => repoPage.open(info.full_name)}
                oncontextmenu={(e) => menu(e, row)}
              >
                <td class="who">
                  <button class="link name" title={info.full_name}>{info.name}</button>
                  <span class="muted">{info.description || info.language}</span>
                </td>
                <td class="num" class:none={!open?.length}>{open?.length ?? ""}</td>
                <td class="num" class:none={!issues(row)}>{issues(row)}</td>
                <td class="muted">{release?.tag ?? ""}</td>
                <td class="muted">{ago(info.pushed_at)}</td>
                <td>
                  {#if local}
                    {@const now = describeRepo(local)}
                    <span class:late={now.warn} class:muted={!now.short} title={now.long}>
                      {now.short || "Up to date"}
                    </span>
                  {:else}<span class="none">No</span>{/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}

      {#if pulls.length}
        <h3>Open pull requests</h3>
        <ul>
          {#each pulls as { repo: r, pull } (r.full_name + pull.number)}
            {@const status = pullStatus({ ...pull, mergedAt: pull.merged_at })}
            <li>
              <button
                class="ghost"
                onclick={() => repoPage.open(r.full_name, "pulls", pull.number)}
              >
                <span class="mark" class:good={status === "open"} title={status}>
                  <LucideIcon name="git-pull-request" />
                </span>
                <span class="title">{pull.title}</span>
                <span class="muted">{r.name} #{pull.number}</span>
                <span class="muted when">{ago(pull.updated_at)}</span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}

      {#if strays.length}
        <h3>Only on this computer</h3>
        <ul>
          {#each strays as local (local.path)}
            <li>
              <button
                class="ghost"
                title={local.path}
                onclick={(e) =>
                  local.repo ? repoPage.open(local.repo, "changes") : strayMenu(e, local)}
                oncontextmenu={(e) => strayMenu(e, local)}
              >
                <LucideIcon name="folder-git" />
                <span class="title">{local.name}</span>
                <span class="muted">{local.repo ?? "Not matched with GitHub"}</span>
                <span class="when" class:late={describeRepo(local).warn}>
                  {describeRepo(local).short || local.branch}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
      {#if !localRepos.folder && !localRepos.list.length}
        <p class="hint">
          <button class="link" onclick={() => localRepos.chooseFolder()}>
            Choose the folder with your repositories
          </button>
          to see which are up to date here, and to commit and push from this page
        </p>
      {/if}
    {/if}
  </div>
</div>

<style>
  .page {
    max-width: 1120px;
    margin: 0 auto;
  }
  nav {
    display: flex;
    gap: 4px;
    margin: 0 0 20px -12px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  nav button {
    flex: none;
  }
  nav [aria-current] {
    background: var(--panel-2);
    color: var(--text);
  }
  table {
    width: calc(100% + 24px);
    margin: 0 -12px;
    border-collapse: separate;
    border-spacing: 0;
  }
  th {
    padding: 0 12px 8px;
    text-align: left;
    font-size: 13px;
    font-weight: 400;
    color: var(--muted);
    white-space: nowrap;
  }
  td {
    height: 52px;
    padding: 0 12px;
    white-space: nowrap;
    transition: background-color var(--quick);
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover td {
    background: var(--panel-2);
  }
  td:first-child {
    border-radius: var(--radius-sm) 0 0 var(--radius-sm);
  }
  td:last-child {
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  }
  .num {
    text-align: right;
  }
  .who {
    width: 100%;
    max-width: 0;
  }
  .who > * {
    display: block;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name {
    color: var(--text);
    text-align: left;
  }
  .rest {
    opacity: 0.6;
  }
  .none {
    color: var(--muted);
  }
  .late {
    color: var(--project);
  }
  .good {
    color: var(--good);
  }
  .error {
    color: var(--danger);
  }
  h3 {
    margin: 32px 0 4px;
    color: var(--muted);
  }
  ul {
    margin: 0 -12px;
    padding: 0;
    list-style: none;
  }
  li button {
    width: 100%;
    height: 36px;
    justify-content: flex-start;
    gap: 12px;
    font-size: 13px;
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
  .when {
    min-width: 88px;
    text-align: right;
  }
  .mark {
    display: inline-flex;
  }
  .hint {
    margin-top: 32px;
    color: var(--muted);
  }
  @media (max-width: 960px) {
    :is(th, td):nth-child(4),
    :is(th, td):nth-child(5) {
      display: none;
    }
  }
</style>
