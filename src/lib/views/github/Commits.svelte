<script lang="ts">
  import Reading from "../../ui/Reading.svelte";
  import { openExternal } from "../../app/external";
  import { copyText } from "../../app/fileActions";
  import Diff from "../../github/Diff.svelte";
  import { webDiff } from "../../github/diff";
  import { repoPage } from "../../github/page.svelte";
  import { Pages } from "../../github/pages.svelte";
  import { ago, PAGE, web, type WebCommit } from "../../github/web";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../../ui/menu.svelte";
  import More from "./More.svelte";

  /** A branch's commits, and what each one changed. */
  let { repo, main }: { repo: string; main: string } = $props();

  let branches = $state<string[]>([]);
  const branch = $derived(repoPage.branch || main);
  const list = $derived(new Pages((page) => web.commits(repo, branch, page), PAGE));

  $effect(() => {
    void web.branches(repo).then(
      (found) => (branches = found.map((b) => b.name)),
      () => {},
    );
  });

  const subject = (c: WebCommit) => c.commit.message.split("\n")[0];
  const rest = (c: WebCommit) => c.commit.message.split("\n").slice(1).join("\n").trim();

  function menu(event: MouseEvent, c: WebCommit) {
    contextMenu.show(event, [
      { label: "Copy its id", icon: "copy", run: () => copyText(c.sha, "the commit's id") },
      ...(c.html_url
        ? [
            {
              label: "Open on GitHub",
              icon: "external-link",
              run: () => openExternal(c.html_url),
            },
          ]
        : []),
    ]);
  }
</script>

{#if repoPage.item}
  <button class="ghost back" onclick={() => repoPage.show("commits", null, repoPage.branch)}>
    <LucideIcon name="arrow-left" /> Commits
  </button>
  {#await web.commit(repo, repoPage.item)}
    <Reading />
  {:then c}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div oncontextmenu={(e) => menu(e, c)}>
      <h2>{subject(c)}</h2>
      <p class="muted meta">
        {c.sha.slice(0, 7)} · {c.commit.author?.name} · {ago(c.commit.author?.date)}
      </p>
      {#if rest(c)}<p class="text">{rest(c)}</p>{/if}
    </div>
    <Diff files={webDiff(c.files ?? [])} />
  {:catch error}
    <p class="error">{error}</p>
  {/await}
{:else}
  <select
    aria-label="Branch"
    value={branch}
    onchange={(e) => repoPage.show("commits", null, e.currentTarget.value)}
  >
    {#each new Set([main, branch, ...branches]) as b (b)}<option value={b}>{b}</option>{/each}
  </select>
  <ul class="rows">
    {#each list.items as c (c.sha)}
      <li>
        <button
          class="ghost"
          onclick={() => repoPage.show("commits", c.sha, repoPage.branch)}
          oncontextmenu={(e) => menu(e, c)}
        >
          <LucideIcon name="git-commit-horizontal" />
          <span class="title">{subject(c)}</span>
          <span class="muted">{c.commit.author?.name}</span>
          <span class="muted when">{ago(c.commit.author?.date)}</span>
        </button>
      </li>
    {/each}
  </ul>
  <More {list} none="No commits on this branch" />
{/if}

<style>
  .meta {
    margin: 4px 0 16px;
  }
  .text {
    margin-bottom: 16px;
    white-space: pre-line;
  }
  .rows {
    margin-top: 8px;
  }
</style>
