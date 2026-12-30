<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "../app/state.svelte";
  import { openExternal } from "../app/external";
  import { github } from "../github/githubStore.svelte";
  import NewPull from "../github/NewPull.svelte";
  import { MERGE_METHODS, web, type MergeMethod, type Talk } from "../github/web";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import Sheet from "../ui/Sheet.svelte";
  import { pullStatus } from "./automate";
  import { mentions, type ProjectTask } from "./projects";
  import { stateLabel } from "./states";

  /**
   * A task is going to a state that means something on GitHub (a pull request is open, or
   * merged) and it isn't so yet: asks which one, and does it.
   */
  let {
    task,
    mark,
    need,
    onlink,
    onmove,
    onclose,
  }: {
    task: ProjectTask;
    mark: string;
    need: "open" | "merged";
    /** Writes the pull request on the task. */
    onlink: (pull: number) => Promise<unknown>;
    onmove: () => unknown;
    onclose: () => void;
  } = $props();

  const repo = $derived(task.project.repo!);
  const pulls = $derived(github.activity(github.info(repo)?.full_name ?? repo)?.pulls ?? []);
  const linked = $derived(task.id ? (github.links.get(task.id)?.pulls ?? []) : []);
  const draft = $derived(linked.find((p) => p.status === "draft"));
  /** The pull request to merge. */
  let picked = $state<number | null>(null);
  let pull = $state<Talk | null>(null);
  let method = $state<MergeMethod>("merge");
  let making = $state(false);
  let busy = $state(false);
  let error = $state("");

  onMount(() => {
    const ready = linked.find((p) => p.status === "open") ?? draft;
    if (need === "merged" && ready) void pick(ready.number);
  });

  /** Pull requests it could be: open ones, and for "merged" the ones merged lately. */
  const choices = $derived(
    pulls
      .map((p) => ({ ...p, status: pullStatus({ ...p, mergedAt: p.merged_at }) }))
      .filter((p) => p.status === "open" || (need === "merged" && p.status === "merged"))
      .slice(0, 12),
  );
  const branch = $derived.by(() => {
    if (!task.id || !task.project.key) return "";
    const names = Object.keys(github.activity(repo)?.branches ?? {});
    return names.find((b) => mentions(b, [task.project.key!]).includes(task.id!)) ?? "";
  });

  async function attempt(work: () => Promise<unknown>) {
    busy = true;
    error = "";
    try {
      await work();
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }

  function pick(number: number) {
    picked = number;
    pull = null;
    return attempt(async () => (pull = await web.pull(repo, number)));
  }

  async function choose(number: number, status: string) {
    if (need === "merged" && status !== "merged") return pick(number);
    await attempt(async () => {
      await onlink(number);
      onmove();
    });
  }

  function merge() {
    const number = picked!;
    return attempt(async () => {
      await web.merge(repo, number, method);
      if (!linked.some((p) => p.number === number)) await onlink(number);
      await github.readPulls(repo).catch(() => {});
      onmove();
    });
  }

  const blocked = $derived(
    pull?.draft
      ? "It's still a draft: mark it as ready on GitHub first"
      : pull?.mergeable === false
        ? "It has conflicts: solve them first"
        : pull?.mergeable_state === "blocked"
          ? "A rule on GitHub is holding it: a review, or checks"
          : "",
  );
</script>

<Sheet label="Move to {stateLabel(mark)}" width={520} fit {onclose}>
  <h2>
    {need === "open" ? "Which pull request is it in?" : "Which pull request finishes it?"}
  </h2>
  <p class="muted">
    {task.id} moves to {stateLabel(mark)} when its pull request is {need}
  </p>

  {#if making}
    <NewPull
      {repo}
      head={branch}
      title="{task.title} ({task.id})"
      body="Closes {task.id}."
      confirm="Open and move"
      oncancel={() => (making = false)}
      ondone={() => onmove()}
    />
  {:else if picked}
    <div class="picked">
      <LucideIcon name="git-pull-request" />
      <span>{pull?.title ?? "Reading it"}</span>
      <span class="muted">#{picked}</span>
    </div>
    {#if blocked}<p class="late">{blocked}</p>{/if}
    <label>
      How
      <select bind:value={method}>
        {#each MERGE_METHODS as m (m.id)}<option value={m.id}>{m.label}</option>{/each}
      </select>
    </label>
  {:else}
    {#if draft && need === "open"}
      <p class="late">
        #{draft.number} is still a draft.
        <button class="link" onclick={() => openExternal(draft.url)}>
          Mark it as ready on GitHub
        </button>
      </p>
    {/if}
    <ul>
      {#each choices as p (p.number)}
        <li>
          <button class="ghost" disabled={busy} onclick={() => choose(p.number, p.status)}>
            <span class={p.status}>
              <LucideIcon name={p.status === "merged" ? "git-merge" : "git-pull-request"} />
            </span>
            <span class="title">{p.title}</span>
            <span class="muted">#{p.number}</span>
          </button>
        </li>
      {:else}
        <li class="muted">None are open in {repo}</li>
      {/each}
    </ul>
    <button class="ghost new" onclick={() => (making = true)}>
      <LucideIcon name="plus" /> New pull request
    </button>
  {/if}

  {#if error}<p class="error">{error}</p>{/if}
  {#if !making}
    <div class="buttons">
      <button class="ghost" onclick={() => onmove()}>Move it anyway</button>
      {#if picked}
        <button class="ghost" onclick={() => (picked = null)}>Another one</button>
        <button class="primary" disabled={busy || !pull || !!blocked} onclick={merge}>
          {busy && pull ? "Merging" : "Merge and move"}
        </button>
      {/if}
    </div>
  {/if}
  {#if !github.info(repo)}
    <p class="muted small note">
      Your GitHub App can't see {repo}:
      <button
        class="link"
        onclick={() =>
          openExternal(`https://github.com/apps/${app.settings.github.appSlug}/installations/new`)}
      >
        install it there
      </button>
    </p>
  {/if}
</Sheet>

<style>
  h2 + p {
    margin: 4px 0 16px;
  }
  ul {
    max-height: 280px;
    margin: 0 -12px;
    padding: 0;
    overflow: auto;
    list-style: none;
  }
  li.muted {
    padding: 0 12px 8px;
  }
  li button {
    width: 100%;
    height: 36px;
    justify-content: flex-start;
  }
  li span:not(.title) {
    display: inline-flex;
  }
  .title {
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
  .new {
    margin-left: -12px;
  }
  .picked {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 12px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--muted);
  }
  select {
    flex: 1;
    color: var(--text);
  }
  .late {
    margin-bottom: 12px;
    color: var(--project);
  }
  .error {
    margin-top: 12px;
    color: var(--danger);
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
  }
  .note {
    margin-top: 12px;
  }
</style>
