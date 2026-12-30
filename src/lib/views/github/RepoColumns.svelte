<script lang="ts">
  import { openExternal } from "../../app/external";
  import { github } from "../../github/githubStore.svelte";
  import { repoPage, type Section } from "../../github/page.svelte";
  import { Pages } from "../../github/pages.svelte";
  import { ago, PAGE, talkIcon, talkStatus, web, type Talk } from "../../github/web";
  import { describeRepo } from "../../repos/repos";
  import { localRepos } from "../../repos/repoStore.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import More from "./More.svelte";

  /** Everything on a project's repository side by side; a click opens it on the GitHub page. */
  let { repo }: { repo: string } = $props();

  interface Row {
    id: string;
    title: string;
    /** The grey line under it. */
    about: string;
    icon: string;
    tone?: string;
    open: () => void;
  }

  const main = $derived(github.info(repo)?.default_branch ?? "HEAD");
  const local = $derived(localRepos.of(repo));

  const talks = (kind: "pulls" | "issues") =>
    new Pages<Talk>(
      (page) => web[kind](repo, "all", page),
      PAGE,
      (t) => kind === "pulls" || !t.pull_request,
    );
  const pulls = $derived(talks("pulls"));
  const issues = $derived(talks("issues"));
  const commits = $derived(new Pages((page) => web.commits(repo, main, page), PAGE));
  const releases = $derived(new Pages((page) => web.releases(repo, page), PAGE));
  const branches = $derived(new Pages((page) => web.branches(repo, page), 100));

  const talkRow = (kind: "pulls" | "issues", t: Talk): Row => ({
    id: String(t.number),
    title: t.title,
    about: `#${t.number}, ${ago(t.updated_at)}`,
    icon: talkIcon(kind, t),
    tone: talkStatus(kind, t),
    open: () => repoPage.open(repo, kind, t.number),
  });

  const columns = $derived<
    { section: Section; label: string; none: string; list: Pages<any>; rows: Row[] }[]
  >([
    {
      section: "pulls",
      label: "Pull requests",
      none: "None yet",
      list: pulls,
      rows: pulls.items.map((t) => talkRow("pulls", t)),
    },
    {
      section: "issues",
      label: "Issues",
      none: "None yet",
      list: issues,
      rows: issues.items.map((t) => talkRow("issues", t)),
    },
    {
      section: "commits",
      label: "Commits",
      none: "None yet",
      list: commits,
      rows: commits.items.map((c) => ({
        id: c.sha,
        title: c.commit.message.split("\n")[0],
        about: [c.commit.author?.name, ago(c.commit.author?.date)].filter(Boolean).join(", "),
        icon: "git-commit-horizontal",
        open: () => repoPage.open(repo, "commits", c.sha),
      })),
    },
    {
      section: "releases",
      label: "Releases",
      none: "None yet",
      list: releases,
      rows: releases.items.map((r) => ({
        id: String(r.id),
        title: r.name || r.tag_name,
        about: `${r.tag_name}, ${r.draft ? "draft" : ago(r.published_at ?? r.created_at)}`,
        icon: "tag",
        open: () => repoPage.open(repo, "releases"),
      })),
    },
    {
      section: "branches",
      label: "Branches",
      none: "None yet",
      list: branches,
      rows: branches.items.map((b) => ({
        id: b.name,
        title: b.name,
        about: b.name === main ? "the main one" : b.commit.sha.slice(0, 7),
        icon: "git-branch",
        open: () => repoPage.open(repo, "branches"),
      })),
    },
  ]);
</script>

<p class="muted top">
  <span>
    {local
      ? [local.branch, (describeRepo(local).short || "up to date").toLowerCase()]
          .filter(Boolean)
          .join(", ")
      : "Not on this computer"}
  </span>
  <button class="link" onclick={() => repoPage.open(repo)}>Manage {repo.split("/")[1]}</button>
  <button class="link" onclick={() => openExternal(`https://github.com/${repo}`)}>On GitHub</button>
</p>
<div class="columns">
  {#each columns as column (column.section)}
    <section>
      <h3>
        <button class="link" onclick={() => repoPage.open(repo, column.section)}>
          {column.label}
        </button>
        <span class="muted">{column.rows.length || ""}{column.list.more ? "+" : ""}</span>
      </h3>
      <ul>
        {#each column.rows as row (row.id)}
          <li>
            <button class="ghost" title={row.title} onclick={row.open}>
              <span class="mark {row.tone ?? ''}"><LucideIcon name={row.icon} /></span>
              <span class="text">
                <span class="title">{row.title}</span>
                <span class="muted">{row.about}</span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
      <div class="more"><More list={column.list} none={column.none} /></div>
    </section>
  {/each}
</div>

<style>
  .top {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    margin-bottom: 16px;
    font-size: 13px;
  }
  .columns {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(216px, 1fr);
    gap: 8px;
    margin: 0 -8px;
    padding-bottom: 16px;
    overflow-x: auto;
  }
  section {
    min-width: 0;
  }
  h3 {
    display: flex;
    gap: 8px;
    padding: 0 8px 4px;
  }
  h3 .link {
    color: var(--soft);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    width: 100%;
    height: auto;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 8px;
    padding: 8px;
    text-align: left;
  }
  .mark {
    display: inline-flex;
    padding-top: 2px;
    color: var(--muted);
  }
  .mark.open {
    color: var(--good);
  }
  .mark.merged {
    color: var(--accent);
  }
  .mark.closed {
    color: var(--danger);
  }
  .text {
    flex: 1;
    min-width: 0;
    font-size: 12px;
    line-height: 16px;
  }
  .title {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    font-size: 14px;
    line-height: 20px;
    color: var(--text);
  }
  .more {
    padding: 0 8px;
  }
</style>
