<script lang="ts">
  import { fade } from "svelte/transition";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { addLayer } from "../ui/layers";
  import { portal } from "../ui/portal";
  import { photoDate } from "./contact";
  import { listPhotos, saveField } from "./contactStore";
  import type { Pictures } from "./kind";
  import { imageUrl } from "./vaultImages";

  /** A note's pictures, newest first, once it has any. Click one to see it big. */
  let {
    path,
    current,
    folder,
    field,
    useLabel,
    reload = 0,
    onadd,
  }: Pictures & {
    path: string;
    /** Change it to read the folder again. */
    reload?: number;
    onadd: () => void;
  } = $props();

  /** "#41 · 2026-12-16" for pull request screenshots, the day for the rest. */
  function label(picture: string): string {
    const pr = /PR (\d+)-\d+\.[a-z0-9]+$/i.exec(picture)?.[1];
    return pr ? `#${pr} · ${photoDate(picture)}` : photoDate(picture);
  }

  let photos = $state<{ path: string; url: string }[]>([]);
  let open = $state<{ path: string; url: string } | null>(null);

  $effect(() => {
    void current; // a new photo means a new picture in the folder
    void reload;
    void load(path, folder);
  });

  async function load(note: string, where: string) {
    const found = await listPhotos(note, where);
    const loaded = await Promise.all(found.map(async (p) => ({ path: p, url: await imageUrl(p) })));
    photos = loaded.filter((p): p is { path: string; url: string } => Boolean(p.url));
  }

  $effect(() => (open ? addLayer(() => (open = null)) : undefined));

  /** The picture before or after the open one. */
  function step(by: number) {
    const at = photos.findIndex((p) => p.path === open?.path);
    open = photos[(at + by + photos.length) % photos.length];
  }

  function onKey(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  }
</script>

<svelte:window onkeydown={onKey} />

{#if photos.length}
  <section>
    <div class="grid" class:wide={field === "banner"}>
      {#each photos as photo (photo.path)}
        <button title={label(photo.path)} onclick={() => (open = photo)}>
          <img src={photo.url} alt={label(photo.path)} loading="lazy" />
        </button>
      {/each}
      <button class="add" title="Add pictures" onclick={onadd}><LucideIcon name="plus" /></button>
    </div>
  </section>
{/if}

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="viewer" use:portal transition:fade={{ duration: 160 }} onclick={() => (open = null)}>
    <img src={open.url} alt={label(open.path)} />
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="bar float" onclick={(e) => e.stopPropagation()}>
      <span>{label(open.path)}</span>
      {#if open.path !== current}
        <button class="ghost" onclick={() => (saveField(path, field, open!.path), (open = null))}>
          {useLabel}
        </button>
      {/if}
      <button class="ghost icon" title="Close (Esc)" onclick={() => (open = null)}>
        <LucideIcon name="x" />
      </button>
    </div>
  </div>
{/if}

<style>
  section {
    margin-top: 40px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
    gap: 8px;
  }
  .grid button {
    aspect-ratio: 1;
    padding: 0;
    overflow: hidden;
    border-radius: 10px;
  }
  .grid.wide {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  }
  .grid.wide button {
    aspect-ratio: 16 / 10;
  }
  .grid img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform var(--move);
  }
  .grid button:hover img {
    transform: scale(1.03);
  }
  .add {
    background: none;
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--muted);
  }
  .viewer {
    position: fixed;
    inset: 0;
    z-index: 45;
    display: grid;
    place-items: center;
    padding: 32px 32px 88px;
    background: rgb(0 0 0 / 0.8);
  }
  .viewer img {
    max-width: 100%;
    max-height: calc(100vh - 120px);
    border-radius: 10px;
  }
  .bar {
    position: fixed;
    bottom: 24px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 4px 4px 16px;
  }
</style>
