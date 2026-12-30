<script lang="ts">
  import Reading from "../../ui/Reading.svelte";
  import { fade } from "svelte/transition";
  import { openExternal } from "../../app/external";
  import { copyText } from "../../app/fileActions";
  import Diff from "../../github/Diff.svelte";
  import { webDiff } from "../../github/diff";
  import { github } from "../../github/githubStore.svelte";
  import Html from "../../github/Html.svelte";
  import { repoPage } from "../../github/page.svelte";
  import { Pages } from "../../github/pages.svelte";
  import {
    ago,
    MERGE_METHODS,
    PAGE,
    web,
    type Comment,
    type MergeMethod,
    type Talk,
    type WebCommit,
    type WebFile,
  } from "../../github/web";
  import { pullStatus } from "../../projects/automate";
  import { localRepos } from "../../repos/repoStore.svelte";
  import { dialog } from "../../ui/dialog.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../../ui/menu.svelte";
  import { notify } from "../../ui/notify.svelte";
  import More from "./More.svelte";

  /** Pull requests or issues: the list, and one of them with everything said and changed. */
  let { repo, kind, onnew }: { repo: string; kind: "pulls" | "issues"; onnew: () => void } =
    $props();

  let which = $state("open");
  const list = $derived(
    new Pages<Talk>(
      (page) => web[kind](repo, which, page),
      PAGE,
      (t) => kind === "pulls" || !t.pull_request,
    ),
  );

  let talk = $state<Talk | null>(null);
  let comments = $state<Comment[]>([]);
  let commits = $state<WebCommit[]>([]);
  let files = $state<WebFile[]>([]);
  let error = $state("");
  let reply = $state("");
  let busy = $state(false);

  $effect(() => {
    talk = null;
    if (repoPage.item) void load(Number(repoPage.item));
  });

  async function load(n: number) {
    error = "";
    try {
      const [found, said, made, touched] = await Promise.all([
        kind === "pulls" ? web.pull(repo, n) : web.issue(repo, n),
        web.comments(repo, n),
        kind === "pulls" ? web.pullCommits(repo, n) : [],
        kind === "pulls" ? web.pullFiles(repo, n) : [],
      ]);
      if (repoPage.item !== String(n)) return;
      talk = found;
      comments = said;
      commits = made;
      files = touched;
    } catch (e) {
      error = String(e);
    }
  }

  /** Does something on GitHub, then reads it again. */
  async function act(work: () => Promise<unknown>): Promise<boolean> {
    if (busy || !talk) return false;
    busy = true;
    const n = talk.number;
    try {
      await work();
      await load(n);
      if (kind === "pulls") void github.sync();
      return true;
    } catch (e) {
      notify.show(String(e), "error", 6000);
      return false;
    } finally {
      busy = false;
    }
  }

  const statusOf = (t: Talk) =>
    kind === "issues"
      ? t.state
      : pullStatus({ state: t.state, draft: !!t.draft, mergedAt: t.merged_at ?? "" });
  const LABEL = { open: "Open", draft: "Draft", merged: "Merged", closed: "Closed" };
  const icon = (t: Talk) =>
    kind === "issues"
      ? t.state === "open"
        ? "circle-dot"
        : "circle-check"
      : t.merged_at
        ? "git-merge"
        : "git-pull-request";

  /** Why it can't be merged yet, if GitHub says so. */
  const problem = $derived.by(() => {
    if (kind !== "pulls" || !talk || talk.state !== "open") return "";
    if (talk.draft) return "It's a draft: mark it as ready on GitHub to merge it";
    if (talk.mergeable === false) return "It has conflicts with the branch it goes into";
    if (talk.mergeable_state === "blocked")
      return "A rule on GitHub is holding it: a review, or checks";
    if (talk.mergeable_state === "unstable") return "Some checks haven't passed";
    return "";
  });

  async function merge(method: MergeMethod) {
    const t = talk!;
    const sure = await dialog.confirm({
      title: `Merge #${t.number} into ${t.base?.ref}?`,
      body: t.title,
      confirm: "Merge",
    });
    if (!sure || !(await act(() => web.merge(repo, t.number, method)))) return;
    const own = t.head?.repo?.full_name === repo && t.head.ref !== t.base?.ref;
    notify.show(
      `Merged #${t.number}`,
      "info",
      8000,
      own
        ? {
            label: "Delete its branch",
            run: () =>
              web
                .deleteBranch(repo, t.head!.ref)
                .then(() => notify.show(`Deleted ${t.head!.ref}`))
                .catch((e) => notify.show(String(e), "error")),
          }
        : undefined,
    );
  }

  async function say() {
    const text = reply.trim();
    if (text && (await act(() => web.comment(repo, talk!.number, text)))) reply = "";
  }

  function menu(event: MouseEvent, t: Talk) {
    const local = localRepos.of(repo);
    const branch = t.head?.repo?.full_name === repo ? t.head.ref : null;
    contextMenu.show(event, [
      { label: "Open on GitHub", icon: "external-link", run: () => openExternal(t.html_url) },
      { label: "Copy its link", icon: "link", run: () => copyText(t.html_url, "the link") },
      ...(local && branch && t.state === "open"
        ? [
            {
              label: "Switch to its branch here",
              icon: "git-branch",
              run: () =>
                localRepos
                  .work(local, { do: "switch", branch, create: false })
                  .then(() => notify.show(`On ${branch} now`))
                  .catch((e) => notify.show(String(e), "error", 6000)),
            },
          ]
        : []),
    ]);
  }
</script>

{#if repoPage.item}
  <button class="ghost back" onclick={() => repoPage.show(kind)}>
    <LucideIcon name="arrow-left" />
    {kind === "pulls" ? "Pull requests" : "Issues"}
  </button>
  {#if error}<p class="error">{error}</p>
  {:else if !talk}<Reading />
  {:else}
    {@const t = talk}
    <div in:fade={{ duration: 160 }}>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <header oncontextmenu={(e) => menu(e, t)}>
        <h2>{t.title}</h2>
        <p class="muted">
          <span class={statusOf(t)}>{LABEL[statusOf(t)]}</span>
          · #{t.number} ·
          {#if t.head && t.base}{t.head.ref} into {t.base.ref} ·{/if}
          {t.user?.login} · {ago(t.created_at)}
        </p>
      </header>
      {#if t.body_html}<Html html={t.body_html} />{/if}

      {#if t.state === "open"}
        <div class="actions">
          {#if kind === "pulls"}
            <button
              class="primary"
              disabled={busy || t.draft || t.mergeable === false}
              onclick={(e) =>
                contextMenu.showBelow(
                  e.currentTarget,
                  MERGE_METHODS.map((m) => ({ label: m.label, run: () => merge(m.id) })),
                )}
            >
              Merge <LucideIcon name="chevron-down" size={14} />
            </button>
          {/if}
          <button
            class="ghost"
            disabled={busy}
            onclick={() => act(() => web.setState(repo, kind, t.number, "closed"))}
          >
            {kind === "pulls" ? "Close without merging" : "Close issue"}
          </button>
          {#if problem}<span class="muted small">{problem}</span>{/if}
        </div>
      {:else if !t.merged_at}
        <div class="actions">
          <button
            disabled={busy}
            onclick={() => act(() => web.setState(repo, kind, t.number, "open"))}
          >
            Open it again
          </button>
        </div>
      {/if}

      {#if kind === "pulls"}
        <h3>{commits.length} {commits.length === 1 ? "commit" : "commits"}</h3>
        <ul class="rows">
          {#each commits as c (c.sha)}
            <li>
              <button class="ghost" onclick={() => repoPage.show("commits", c.sha)}>
                <LucideIcon name="git-commit-horizontal" />
                <span class="title">{c.commit.message.split("\n")[0]}</span>
                <span class="muted when">{ago(c.commit.author?.date)}</span>
              </button>
            </li>
          {/each}
        </ul>
        <h3>{files.length} {files.length === 1 ? "file" : "files"} changed</h3>
        <Diff files={webDiff(files)} />
      {/if}

      {#if comments.length}<h3>Comments</h3>{/if}
      {#each comments as c (c.id)}
        <article in:fade={{ duration: 200 }}>
          <p class="muted small">{c.user?.login} · {ago(c.created_at)}</p>
          <Html html={c.body_html ?? ""} />
        </article>
      {/each}
      <div class="reply">
        <textarea bind:value={reply} rows="2" placeholder="Add a comment" aria-label="Comment"
        ></textarea>
        {#if reply.trim()}
          <button disabled={busy} onclick={say} transition:fade={{ duration: 120 }}>Comment</button>
        {/if}
      </div>
    </div>
  {/if}
{:else}
  <div class="bar">
    <select aria-label="Which ones" bind:value={which}>
      <option value="open">Open</option>
      <option value="closed">Closed</option>
      <option value="all">All</option>
    </select>
    <button class="ghost" onclick={onnew}>
      <LucideIcon name="plus" />
      {kind === "pulls" ? "New pull request" : "New issue"}
    </button>
  </div>
  <ul class="rows">
    {#each list.items as t (t.number)}
      <li>
        <button
          class="ghost"
          onclick={() => repoPage.show(kind, t.number)}
          oncontextmenu={(e) => menu(e, t)}
        >
          <span class="mark {statusOf(t)}" title={LABEL[statusOf(t)]}>
            <LucideIcon name={icon(t)} />
          </span>
          <span class="title">{t.title}</span>
          {#each t.labels ?? [] as label (label.name)}<span class="muted">{label.name}</span>{/each}
          <span class="muted">#{t.number}</span>
          <span class="muted when">{ago(t.updated_at)}</span>
        </button>
      </li>
    {/each}
  </ul>
  <More {list} none={which === "open" ? "None open" : "None"} />
{/if}

<style>
  header {
    margin-bottom: 16px;
  }
  header p {
    margin-top: 4px;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .actions {
    align-items: center;
    margin: 16px 0 8px;
  }
  h3 {
    margin: 24px 0 8px;
  }
  article {
    margin-bottom: 8px;
    padding: 12px 16px;
    border-radius: var(--radius-sm);
    box-shadow: 0 0 0 1px var(--line);
  }
  article p {
    margin-bottom: 4px;
  }
  .reply {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    margin-top: 24px;
  }
  .reply textarea {
    width: 100%;
  }
  .mark {
    display: inline-flex;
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
</style>
