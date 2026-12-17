<script lang="ts">
  import Icon from "../ui/Icon.svelte";
  import { photoDate } from "./contact";
  import { photoFolder } from "./contact";
  import { addPicture, listPhotos, saveField } from "./contactStore";
  import { imageUrl } from "./vaultImages";

  /** Every picture of this person (or place), newest first. Click one to see it big. */
  let {
    path,
    current,
    folder = undefined,
    field = "photo",
    useLabel = "Use as their picture",
    empty = "Pictures you upload to the card above are kept here.",
    canAdd = false,
    reload = 0,
    wide = false,
  }: {
    path: string;
    current: string | null;
    folder?: string;
    field?: string;
    useLabel?: string;
    /** What it says while there are no pictures. */
    empty?: string;
    /** Show an "Add" button (cards that upload pictures themselves leave it off). */
    canAdd?: boolean;
    /** Change it to read the folder again (pictures saved by something else). */
    reload?: number;
    /** Wide tiles, for screenshots. */
    wide?: boolean;
  } = $props();

  let input = $state<HTMLInputElement>();

  async function add(event: Event) {
    const picker = event.currentTarget as HTMLInputElement;
    const files = [...(picker.files ?? [])];
    picker.value = "";
    for (const file of files) await addPicture(folder ?? photoFolder(path), file);
    await load(path, folder);
  }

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

  async function load(note: string, where: string | undefined) {
    const found = await listPhotos(note, where);
    const loaded = await Promise.all(found.map(async (p) => ({ path: p, url: await imageUrl(p) })));
    photos = loaded.filter((p): p is { path: string; url: string } => Boolean(p.url));
  }

  function close(event: KeyboardEvent) {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      open = null;
    }
  }
</script>

<svelte:window onkeydowncapture={close} />

<section class="gallery">
  <h2>
    <Icon name="image" size={15} /> Gallery <span class="count">{photos.length}</span>
    {#if canAdd}
      <button class="ghost add" onclick={() => input?.click()}>Add pictures</button>
      <input bind:this={input} type="file" accept="image/*" multiple hidden onchange={add} />
    {/if}
  </h2>
  {#if photos.length}
    <div class="grid" class:wide>
      {#each photos as photo (photo.path)}
        <button class="thumb" class:current={photo.path === current} onclick={() => (open = photo)}>
          <img src={photo.url} alt="" loading="lazy" />
          <span>{label(photo.path)}</span>
        </button>
      {/each}
    </div>
  {:else}
    <p class="muted">{empty}</p>
  {/if}
</section>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="viewer" onclick={() => (open = null)}>
    <img src={open.url} alt="" />
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="bar" onclick={(e) => e.stopPropagation()}>
      <span>{label(open.path)}</span>
      {#if useLabel && open.path !== current}
        <button onclick={() => (saveField(path, field, open!.path), (open = null))}>
          {useLabel}
        </button>
      {/if}
      <button class="ghost" title="Close (Esc)" onclick={() => (open = null)}>
        <Icon name="x" size={14} />
      </button>
    </div>
  </div>
{/if}

<style>
  .gallery {
    margin: 2rem 0 1.5rem;
  }
  .add {
    margin-left: auto;
    padding: 0.2rem 0.55rem;
    font-size: 0.8rem;
    font-weight: 500;
    text-transform: none;
    letter-spacing: 0;
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin: 0 0 0.75rem;
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .count {
    background: var(--panel-2);
    border-radius: 999px;
    padding: 0 0.45rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
    gap: 0.6rem;
  }
  .thumb {
    position: relative;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    overflow: hidden;
    aspect-ratio: 4 / 5;
    background: var(--panel-2);
  }
  .wide {
    grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
  }
  .wide .thumb {
    aspect-ratio: 16 / 10;
  }
  .thumb.current {
    box-shadow: 0 0 0 2px var(--accent);
  }
  .thumb img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .thumb span {
    position: absolute;
    left: 0.4rem;
    bottom: 0.4rem;
    padding: 0.05rem 0.45rem;
    border-radius: 999px;
    font-size: 0.72rem;
    background: color-mix(in srgb, var(--bg) 70%, transparent);
  }
  p {
    margin: 0;
    font-size: 0.88rem;
  }
  .viewer {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 2rem 2rem 5rem;
    background: rgb(0 0 0 / 0.75);
  }
  .viewer img {
    max-width: 100%;
    max-height: 100%;
    border-radius: var(--radius);
  }
  .bar {
    position: fixed;
    bottom: 1.2rem;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.35rem 0.4rem 0.35rem 1rem;
    border-radius: 999px;
    background: var(--panel);
    box-shadow: var(--shadow);
  }
  .bar button {
    border-radius: 999px;
    display: inline-flex;
  }
</style>
