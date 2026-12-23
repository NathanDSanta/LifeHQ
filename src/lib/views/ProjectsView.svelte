<script lang="ts">
  import { newProject } from "../app/create";
  import { openExternal } from "../app/external";
  import { app } from "../app/state.svelte";
  import { noteEntries, openEntries } from "../app/menus";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { ui } from "../app/ui.svelte";
  import { github } from "../github/githubStore.svelte";
  import { saveField } from "../notes/contactStore";
  import { repoPage } from "../github/page.svelte";
  import { boardOf } from "../projects/folder";
  import { makeFolder, openBoard } from "../projects/open";
  import { projectTasks, readProjects, type Project } from "../projects/projects";
  import { describeRepo } from "../repos/repos";
  import { repoMenu } from "../repos/repoMenu";
  import { localRepos } from "../repos/repoStore.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu, type MenuEntry } from "../ui/menu.svelte";
  import { plainLinks } from "../vault/links";
  import { CLOSED_MARKS } from "../vault/tasks";
  import { workspace } from "../workspace/workspace.svelte";

  /** Your projects and how far along they are, then the repositories nothing follows yet. */
  const STATUS = ["active", "paused", "done", "archived"];
  let showAll = $state(false);

  const projects = $derived(
    readProjects(noteIndex.notes)
      .map((project) => {
        const tasks = projectTasks(project, noteIndex.notes);
        const open = tasks.filter((t) => !CLOSED_MARKS.includes(t.mark));
        const pulls = project.repo
          ? (github.activity(project.repo)?.pulls ?? []).filter((p) => p.state === "open").length
          : 0;
        return {
          project,
          open: open.length,
          done: tasks.filter((t) => /x/i.test(t.mark)).length,
          next: open.find((t) => t.mark === "/") ?? open[0],
          pulls,
          local: localRepos.of(project.repo),
        };
      })
      .sort(
        (a, b) => rank(a.project) - rank(b.project) || a.project.name.localeCompare(b.project.name),
      ),
  );
  const shown = $derived(projects.filter((p) => showAll || rank(p.project) < 2));
  const hidden = $derived(projects.length - shown.length);
  const followed = $derived(new Set(projects.map((p) => p.project.repo?.toLowerCase())));

  /** Repositories on GitHub or on this computer that no project follows. */
  const others = $derived.by(() => {
    const names = [
      ...github.repos.map((r) => r.full_name),
      ...localRepos.list.map((r) => r.repo ?? r.name),
    ];
    return [...new Set(names)]
      .filter((name) => !followed.has(name.toLowerCase()))
      .map((name) => ({
        name,
        local: localRepos.list.find((r) => (r.repo ?? r.name) === name),
        note: github.notePath(name),
      }));
  });

  function rank(p: Project): number {
    const at = STATUS.indexOf(p.status);
    return at === -1 ? 0 : at;
  }

  function projectMenu(event: MouseEvent, { project, local }: (typeof projects)[number]) {
    const list: MenuEntry[] = [
      { label: "Open its board", icon: "kanban", run: () => openBoard(project.path) },
      ...(boardOf(project.path, noteIndex.notes)
        ? []
        : [
            {
              label: "Give it a folder",
              icon: "folder-plus",
              run: () => makeFolder(project.path),
            },
          ]),
      ...openEntries(project.path),
      {
        label: "Status…",
        icon: "flag",
        run: () =>
          contextMenu.next(
            STATUS.map((status) => ({
              label: status[0].toUpperCase() + status.slice(1),
              icon: status === project.status ? "square-check" : undefined,
              run: () => saveField(project.path, "status", status),
            })),
          ),
      },
      ...(project.repo
        ? [
            {
              label: "Open its repository",
              icon: "git-branch",
              run: () => repoPage.open(project.repo!),
            },
          ]
        : []),
      ...(local ? ["-" as const, ...repoMenu(local)] : []),
      "-",
      ...noteEntries(project.path),
    ];
    contextMenu.show(event, list);
  }

  function otherMenu(event: MouseEvent, { name, local, note }: (typeof others)[number]) {
    contextMenu.show(event, [
      { label: "Start a project for it", icon: "folder-kanban", run: () => follow(name) },
      ...(note ? [{ label: "Open its note", icon: "file-text", run: () => app.open(note) }] : []),
      ...(name.includes("/")
        ? [
            {
              label: "Open on GitHub",
              icon: "external-link",
              run: () => openExternal(`https://github.com/${name}`),
            },
          ]
        : []),
      ...(local ? ["-" as const, ...repoMenu(local)] : []),
    ]);
  }

  async function follow(name: string) {
    const path = await newProject(name.split("/").pop());
    if (path && name.includes("/")) await saveField(path, "repo", name);
  }
</script>

<div class="view">
  <div class="page">
    <header class="view-head">
      <div>
        <h1>Projects</h1>
        <p>
          {#if localRepos.folder}
            {localRepos.busy ? "Updating your local copies" : localRepos.summary}
          {:else}
            <button class="link" onclick={() => ui.openSettings("github")}>
              Keep local copies of your repositories up to date
            </button>
          {/if}
        </p>
      </div>
      <button class="ghost" onclick={() => newProject()}>
        <LucideIcon name="plus" /> New project
      </button>
    </header>

    <ul>
      {#each shown as row (row.project.path)}
        {@const { project, open, done, next, pulls, local } = row}
        <li>
          <button
            class="ghost row"
            class:rest={rank(project) > 0}
            onclick={(e) =>
              e.ctrlKey || e.metaKey
                ? workspace.open({ kind: "note", path: project.path })
                : app.open(project.path)}
            oncontextmenu={(e) => projectMenu(e, row)}
          >
            <span class="main">
              <span class="name">{project.name}</span>
              <span class="next">
                {next ? plainLinks(next.title) : done ? "All done" : "No tasks yet"}
              </span>
            </span>
            <span class="facts">
              {#if rank(project) > 0}<span>{project.status}</span>{/if}
              {#if pulls}
                <span title="Open pull requests">
                  <LucideIcon name="git-pull-request" size={14} />
                  {pulls}
                </span>
              {/if}
              {#if local && describeRepo(local).short}
                <span class:late={describeRepo(local).warn} title={describeRepo(local).long}>
                  {describeRepo(local).short}
                </span>
              {/if}
              <span>{done} of {open + done}</span>
            </span>
            <span class="track">
              <span style:transform="scaleX({done / Math.max(1, open + done)})"></span>
            </span>
          </button>
        </li>
      {:else}
        <li class="empty muted">
          A project is a folder of notes with a board for its tasks. Give it a repository, and its
          tasks move with your pull requests.
        </li>
      {/each}
    </ul>
    {#if hidden || showAll}
      <button class="ghost more" onclick={() => (showAll = !showAll)}>
        {showAll ? "Hide finished" : `${hidden} finished`}
      </button>
    {/if}

    {#if others.length}
      <h3>Other repositories</h3>
      <ul class="others">
        {#each others as other (other.name)}
          <li>
            <button
              class="ghost row"
              onclick={(e) =>
                github.info(other.name)
                  ? repoPage.open(other.name)
                  : other.name.includes("/")
                    ? openExternal(`https://github.com/${other.name}`)
                    : otherMenu(e, other)}
              oncontextmenu={(e) => otherMenu(e, other)}
            >
              <LucideIcon name="git-branch" />
              <span class="main name">{other.name}</span>
              {#if other.local}
                <span
                  class="facts"
                  class:late={describeRepo(other.local).warn}
                  title={describeRepo(other.local).long}
                >
                  {describeRepo(other.local).short || other.local.branch}
                </span>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .page {
    max-width: 760px;
    margin: 0 auto;
  }
  ul {
    margin: 0 -12px;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 24px;
    width: 100%;
    padding: 12px;
    text-align: left;
    color: var(--text);
  }
  .rest {
    opacity: 0.6;
  }
  .main {
    min-width: 0;
  }
  .name {
    display: block;
    font-size: 15px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .next {
    display: block;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .facts {
    display: flex;
    align-items: center;
    gap: 16px;
    font-size: 13px;
    color: var(--muted);
  }
  .facts span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .late {
    color: var(--project) !important;
  }
  .row .track {
    grid-column: 1 / -1;
    height: 2px;
    margin-top: 4px;
  }
  .empty {
    padding: 0 12px;
    max-width: 480px;
  }
  .more {
    margin-left: -12px;
    color: var(--muted);
  }
  h3 {
    margin: 32px 0 4px;
    color: var(--muted);
  }
  .others .row {
    grid-template-columns: auto 1fr auto;
    gap: 12px;
    padding: 6px 12px;
  }
  .others .row :global(svg) {
    color: var(--muted);
  }
  .others .name {
    font-size: 14px;
  }
</style>
