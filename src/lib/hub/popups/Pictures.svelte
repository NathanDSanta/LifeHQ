<script lang="ts">
  import { onMount } from "svelte";
  import type { FileStore } from "../../fs/types";
  import { importPictures, listPictures, pictureUrl } from "./gallery";

  /**
   * The picture board: the pictures you pinned, and your gallery to pin more
   * from. Import adds pictures from your computer to the vault's Gallery folder.
   */
  let {
    store,
    selected,
    onSelect,
  }: { store: FileStore; selected: string[]; onSelect: (paths: string[]) => void } = $props();

  const MAX_ON_BOARD = 6;
  let all = $state<string[]>([]);
  let urls = $state<Record<string, string>>({});
  let browsing = $state(false);
  let input = $state<HTMLInputElement>();

  onMount(() => void load());

  async function load() {
    all = await listPictures(store);
    for (const path of all) urls[path] = await pictureUrl(store, path);
    if (!selected.length && !all.length) browsing = true;
  }

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const added = await importPictures(store, files);
    await load();
    onSelect([...selected, ...added].slice(-MAX_ON_BOARD));
  }

  function pin(path: string) {
    if (selected.includes(path)) onSelect(selected.filter((p) => p !== path));
    else onSelect([...selected, path].slice(-MAX_ON_BOARD));
  }

  const pinned = $derived(selected.filter((p) => all.includes(p)));
</script>

<div class="pictures">
  <div class="bar">
    <button class:on={!browsing} onclick={() => (browsing = false)}>On the board</button>
    <button class:on={browsing} onclick={() => (browsing = true)}>Gallery ({all.length})</button>
    <span class="grow"></span>
    <button onclick={() => input?.click()}>Import pictures</button>
    <input
      bind:this={input}
      type="file"
      accept="image/*"
      multiple
      hidden
      onchange={(e) => add(e.currentTarget.files)}
    />
  </div>

  {#if browsing}
    {#if all.length}
      <p class="hint">Click a picture to pin it to the board (up to {MAX_ON_BOARD}).</p>
      <div class="grid">
        {#each all as path (path)}
          <button class="thumb" class:on={selected.includes(path)} onclick={() => pin(path)}>
            {#if urls[path]}<img src={urls[path]} alt={path.split("/").pop()} />{/if}
            {#if selected.includes(path)}<span class="pin">📌</span>{/if}
          </button>
        {/each}
      </div>
    {:else}
      <p class="empty">Your gallery is empty. Import some pictures to pin them up.</p>
    {/if}
  {:else if pinned.length}
    <div class="board">
      {#each pinned as path, i (path)}
        <figure style:rotate="{((i * 37) % 7) - 3}deg">
          {#if urls[path]}<img src={urls[path]} alt={path.split("/").pop()} />{/if}
        </figure>
      {/each}
    </div>
  {:else}
    <p class="empty">Nothing pinned yet. Open the gallery and pick some pictures.</p>
  {/if}
</div>

<style>
  .pictures {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .bar {
    display: flex;
    gap: 0.3rem;
    padding: 0.5rem 0.8rem;
  }
  .bar button {
    background: transparent;
    border: 1px solid color-mix(in srgb, var(--hl) 30%, transparent);
    color: var(--fg);
    font-size: 0.82rem;
    border-radius: 999px;
    padding: 0.2rem 0.75rem;
  }
  .bar button.on {
    border-color: var(--hl);
    color: var(--hl);
  }
  .grow {
    flex: 1;
  }
  .hint,
  .empty {
    margin: 0.2rem 0.9rem;
    font-size: 0.82rem;
    opacity: 0.7;
  }
  .empty {
    margin: auto;
    text-align: center;
  }
  .grid {
    flex: 1;
    overflow-y: auto;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
    gap: 0.5rem;
    padding: 0.5rem 0.8rem 0.9rem;
  }
  .thumb {
    position: relative;
    aspect-ratio: 1;
    padding: 0;
    overflow: hidden;
    border-radius: 8px;
    border: 2px solid transparent;
    background: rgb(0 0 0 / 0.25);
  }
  .thumb.on {
    border-color: var(--hl);
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .pin {
    position: absolute;
    top: 2px;
    right: 4px;
  }
  .board {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    justify-content: center;
    gap: 1rem;
    padding: 1rem;
    background: color-mix(in srgb, #c69c6d 30%, var(--bg));
    overflow-y: auto;
  }
  figure {
    margin: 0;
    padding: 0.45rem 0.45rem 1.4rem;
    background: #fdfcf7;
    box-shadow: 0 6px 16px rgb(0 0 0 / 0.35);
  }
  figure img {
    display: block;
    width: 150px;
    height: 120px;
    object-fit: cover;
  }
</style>
