<script lang="ts">
  import { untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { ease } from "../../ui/motion";
  import { flip } from "svelte/animate";
  import Diff from "../../github/Diff.svelte";
  import { parseDiff, type DiffFile } from "../../github/diff";
  import { repoPage } from "../../github/page.svelte";
  import { ago } from "../../github/web";
  import { localRepos } from "../../repos/repoStore.svelte";
  import type { LocalChange, LocalCommit, LocalRepo } from "../../repos/repos";
  import { dialog } from "../../ui/dialog.svelte";
  import { contextMenu } from "../../ui/menu.svelte";
  import { notify } from "../../ui/notify.svelte";

  /** What isn't committed or pushed yet in the clone on this computer. */
  let { local, onpull }: { local: LocalRepo; onpull: (head: string) => void } = $props();

  /** Drawing more than this many rows is slow, and nobody reads them. */
  const SHOWN = 500;
  let files = $state<LocalChange[]>([]);
  let unpushed = $state<LocalCommit[]>([]);
  /** Files left out of the next commit. */
  let left = $state<Record<string, boolean>>({});
  let shown = $state<string | null>(null);
  let diff = $state<DiffFile[] | null>(null);
  let message = $state("");
  let busy = $state(false);
  let read = $state(false);

  const chosen = $derived(files.filter((f) => !left[f.file]).map((f) => f.file));
  const KIND = {
    new: "New",
    changed: "",
    deleted: "Deleted",
    renamed: "Renamed",
    conflict: "Conflict",
  };

  // Read on arrival, when the clone changes, and on coming back from the editor.
  const where = $derived(`${local.path} ${local.branch}`);
  $effect(() => {
    void where;
    untrack(() => void load());
  });

  async function load() {
    try {
      const now = await localRepos.work<{ files: LocalChange[]; unpushed: LocalCommit[] }>(local, {
        do: "changes",
      });
      files = now.files;
      unpushed = now.unpushed;
      const still = files.some((f) => f.file === shown) || unpushed.some((c) => c.sha === shown);
      await show(still ? shown : (files[0]?.file ?? unpushed[0]?.sha ?? null));
    } catch (error) {
      notify.show(String(error), "error");
    } finally {
      read = true;
    }
  }

  async function show(what: string | null) {
    shown = what;
    if (!what) return void (diff = null);
    const file = files.find((f) => f.file === what);
    const text = await localRepos
      .work<string>(local, file ? { do: "diff", file: what } : { do: "show", sha: what })
      .catch((error) => String(error));
    if (shown === what) diff = parseDiff(text, file?.file);
  }

  /** Runs a job, says how it went, and reads the clone again. */
  async function run(work: () => Promise<unknown>, done?: string): Promise<boolean> {
    if (busy) return false;
    busy = true;
    try {
      await work();
      if (done) notify.show(done);
      return true;
    } catch (error) {
      notify.show(String(error), "error", 6000);
      return false;
    } finally {
      busy = false;
      await load();
    }
  }

  async function commit() {
    const text = message.trim();
    if (!text || !chosen.length) return;
    const files = [...chosen];
    if (await run(() => localRepos.work(local, { do: "commit", files, message: text })))
      message = "";
  }

  async function push() {
    const branch = local.branch;
    if (!(await run(() => localRepos.work(local, { do: "push" })))) return;
    notify.show(`Pushed ${branch}`, "info", 6000, {
      label: "Open a pull request",
      run: () => branch && onpull(branch),
    });
  }

  async function discard(names: string[]) {
    const sure = await dialog.confirm({
      title: names.length === 1 ? `Discard ${names[0]}?` : `Discard ${names.length} files?`,
      body: "Its changes go to Git's stash, so “git stash pop” in a terminal brings them back.",
      confirm: "Discard",
      danger: true,
    });
    if (sure) await run(() => localRepos.work(local, { do: "discard", files: names }), "Discarded");
  }

  function fileMenu(event: MouseEvent, file: LocalChange) {
    contextMenu.show(event, [
      {
        label: "Discard its changes…",
        icon: "undo-2",
        danger: true,
        run: () => discard([file.file]),
      },
      ...(files.length > 1
        ? [
            {
              label: "Discard all changes…",
              icon: "trash-2",
              danger: true,
              run: () => discard(files.map((f) => f.file)),
            },
          ]
        : []),
    ]);
  }
</script>

<svelte:window onfocus={() => void load()} />

<div class="work">
  <div class="side">
    {#if files.length}
      <label class="all">
        <input
          type="checkbox"
          checked={chosen.length === files.length}
          indeterminate={chosen.length > 0 && chosen.length < files.length}
          onchange={(e) => {
            const on = e.currentTarget.checked;
            left = on ? {} : Object.fromEntries(files.map((f) => [f.file, true]));
          }}
        />
        {chosen.length} of {files.length}
        {files.length === 1 ? "file" : "files"}
      </label>
      <ul>
        {#each files.slice(0, SHOWN) as file (file.file)}
          <li animate:flip={{ duration: 200, easing: ease }} out:fade={{ duration: 120 }}>
            <input
              type="checkbox"
              aria-label="Commit {file.file}"
              checked={!left[file.file]}
              onchange={(e) => (left[file.file] = !e.currentTarget.checked)}
            />
            <button
              class="ghost"
              class:on={shown === file.file}
              title={file.file}
              onclick={() => show(file.file)}
              oncontextmenu={(e) => fileMenu(e, file)}
            >
              <span class="file">{file.file.split("/").pop()}</span>
              <span class="where">{file.file.split("/").slice(0, -1).join("/")}</span>
              {#if KIND[file.kind]}<span class={file.kind}>{KIND[file.kind]}</span>{/if}
            </button>
          </li>
        {/each}
      </ul>
      {#if files.length > SHOWN}<p class="muted small">And {files.length - SHOWN} more</p>{/if}
      <textarea
        bind:value={message}
        rows="3"
        placeholder="What did you change?"
        aria-label="Commit message"
        onkeydown={(e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && void commit()}
      ></textarea>
      <button
        class="primary"
        disabled={busy || !message.trim() || !chosen.length}
        title="Ctrl+Enter"
        onclick={commit}
      >
        Commit to {local.branch ?? "no branch"}
      </button>
    {:else if read}
      <p class="muted">Everything is committed</p>
    {/if}

    {#if unpushed.length}
      <h3>Not on GitHub yet</h3>
      <ul>
        {#each unpushed as c, i (c.sha)}
          <li>
            <button
              class="ghost"
              class:on={shown === c.sha}
              onclick={() => show(c.sha)}
              oncontextmenu={(e) =>
                contextMenu.show(
                  e,
                  i === 0
                    ? [
                        {
                          label: "Take this commit back",
                          icon: "undo-2",
                          run: () => run(() => localRepos.work(local, { do: "undo" })),
                        },
                      ]
                    : [],
                )}
            >
              <span class="file">{c.message}</span>
              <span class="where">{ago(c.date)}</span>
            </button>
          </li>
        {/each}
      </ul>
      <button class:primary={!files.length} disabled={busy || !local.branch} onclick={push}>
        Push {unpushed.length}
        {unpushed.length === 1 ? "commit" : "commits"}
      </button>
    {:else if read && !files.length}
      <button class="ghost link-like" onclick={() => repoPage.show("commits")}>See commits</button>
    {/if}
  </div>
  <div class="diff">
    {#if diff}<Diff files={diff} />{/if}
  </div>
</div>

<style>
  .work {
    display: grid;
    grid-template-columns: 296px minmax(0, 1fr);
    gap: 24px;
    align-items: start;
  }
  @container repo (max-width: 760px) {
    .work {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .all {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 24px;
    color: var(--muted);
    font-size: 13px;
  }
  ul {
    max-height: 40vh;
    margin: 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  li button {
    flex: 1;
    min-width: 0;
    justify-content: flex-start;
    padding: 0 8px;
    font-size: 13px;
  }
  li button.on {
    background: var(--panel-2);
  }
  .file {
    flex: 0 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text);
  }
  .where {
    flex: 1 1 0;
    min-width: 0;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--muted);
  }
  .new {
    color: var(--good);
  }
  .deleted,
  .conflict {
    color: var(--danger);
  }
  .renamed {
    color: var(--accent);
  }
  h3 {
    margin-top: 16px;
  }
  .link-like {
    align-self: flex-start;
    margin-left: -12px;
  }
</style>
