<script lang="ts">
  import { onMount } from "svelte";
  import { github } from "./githubStore.svelte";
  import { web, type Talk } from "./web";

  /** Opening a pull request: from which branch, into which, and what it says. */
  let {
    repo,
    head = "",
    title = "",
    body = "",
    confirm = "Open pull request",
    oncancel,
    ondone,
  }: {
    repo: string;
    head?: string;
    title?: string;
    body?: string;
    confirm?: string;
    oncancel: () => void;
    ondone: (pull: Talk) => unknown;
  } = $props();

  const main = $derived(github.info(repo)?.default_branch ?? "main");
  let branches = $state<string[]>([]);
  // svelte-ignore state_referenced_locally
  let form = $state({ head, base: "", title, body, draft: false });
  let busy = $state(false);
  let error = $state("");

  onMount(async () => {
    form.base = main;
    try {
      branches = (await web.branches(repo)).map((b) => b.name);
      if (!branches.includes(form.head)) form.head = "";
      const others = branches.filter((b) => b !== main);
      if (!form.head && others.length === 1) form.head = others[0];
    } catch (e) {
      error = String(e);
    }
  });

  async function open() {
    busy = true;
    error = "";
    try {
      const made = await web.newPull(repo, { ...form, title: form.title.trim() });
      await github.readPulls(repo).catch(() => {});
      await ondone(made);
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={(e) => (e.preventDefault(), void open())}>
  <div class="pair">
    <label>
      From
      <select bind:value={form.head}>
        <option value="" disabled>Choose a branch</option>
        {#each branches.filter((b) => b !== form.base) as b (b)}<option value={b}>
            {b}
          </option>{/each}
      </select>
    </label>
    <label>
      Into
      <select bind:value={form.base}>
        {#each branches.length ? branches : [main] as b (b)}<option value={b}>{b}</option>{/each}
      </select>
    </label>
  </div>
  <input bind:value={form.title} placeholder="Title" aria-label="Title" />
  <textarea bind:value={form.body} rows="5" placeholder="What it does" aria-label="Description"
  ></textarea>
  <label class="check"><input type="checkbox" bind:checked={form.draft} /> Still a draft</label>
  {#if error}<p class="error">{error}</p>{/if}
  <div class="buttons">
    <button type="button" class="ghost" onclick={oncancel}>Cancel</button>
    <button class="primary" disabled={busy || !form.head || !form.title.trim()}>
      {busy ? "Opening" : confirm}
    </button>
  </div>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    font-size: 13px;
    color: var(--muted);
  }
  select {
    width: 100%;
    font-size: 14px;
    color: var(--text);
  }
  .check {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    color: var(--soft);
  }
  .error {
    color: var(--danger);
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
