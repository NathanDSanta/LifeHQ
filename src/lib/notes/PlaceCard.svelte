<script lang="ts">
  import { parentOf } from "../fs/path";
  import { workspace } from "../workspace/workspace.svelte";
  import { notify } from "../cmdline/notify.svelte";
  import { openExternal } from "../app/external";
  import Icon from "../ui/Icon.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { searchAddress } from "../places/geocode";
  import { mapFocus } from "../places/mapFocus.svelte";
  import {
    PLACE_CATEGORIES,
    category,
    directionsUrl,
    formatLatLng,
    parseLatLng,
    parseTrip,
    pictureFolder,
    readPlace,
  } from "../places/places";
  import { addPhoto, saveField } from "./contactStore";
  import { imageUrl } from "./vaultImages";

  /** The top of a place note: its picture, what kind of place, where, and how you get there. */
  let { path, content }: { path: string; content: string } = $props();

  const place = $derived(readPlace(path, content));
  const crumbs = $derived(parentOf(path).split("/").filter(Boolean).join(" / "));
  let pictureUrl = $state<string | null>(null);
  let picker = $state<HTMLInputElement>();
  let dropping = $state(false);
  let finding = $state(false);

  $effect(() => {
    const picture = place.picture;
    pictureUrl = null;
    if (picture) void imageUrl(picture).then((url) => (pictureUrl = url));
  });

  function fieldKey(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === "Escape") {
      (event.currentTarget as HTMLInputElement).blur();
    }
    event.stopPropagation();
  }

  function edit(key: "name" | "address", event: Event) {
    const value = (event.currentTarget as HTMLInputElement).value;
    if (value.trim() !== place[key]) void saveField(path, key, value);
  }

  /** Coordinates or a pasted Google Maps / OpenStreetMap link, kept as plain coordinates. */
  function editLocation(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    if (!input.value.trim()) return void saveField(path, "location", "");
    const spot = parseLatLng(input.value);
    if (!spot) return notify.show("Paste coordinates or a Google Maps link", "warn");
    input.value = formatLatLng(spot);
    void saveField(path, "location", input.value);
  }

  function editTrip(event: Event) {
    const value = (event.currentTarget as HTMLInputElement).value.trim();
    if (value && !parseTrip(value)) {
      return notify.show("Write how and how long: bus 50m, car 15m, walk 10m", "warn");
    }
    void saveField(path, "trip", value);
  }

  /** Finds the address on the map, once (the search is shared and polite). */
  async function find() {
    const query = place.address || place.name;
    if (!query) return notify.show("Write the address first", "warn");
    finding = true;
    try {
      const [hit] = await searchAddress(query);
      if (!hit) return notify.show(`Nothing found for “${query}”`, "warn");
      await saveField(path, "location", formatLatLng(hit));
      if (!place.address) await saveField(path, "address", hit.address);
      notify.show(`Found: ${hit.address}`, "info");
    } catch (error) {
      notify.show(String(error), "error");
    } finally {
      finding = false;
    }
  }

  function take(files: FileList | null | undefined) {
    const file = [...(files ?? [])].find((f) => f.type.startsWith("image/"));
    if (file) void addPhoto(path, file, pictureFolder(path), "picture");
  }

  function paste(event: ClipboardEvent) {
    if (workspace.activePath !== path || event.target instanceof HTMLInputElement) return;
    const files = event.clipboardData?.files;
    if (![...(files ?? [])].some((f) => f.type.startsWith("image/"))) return;
    event.preventDefault();
    take(files);
  }

  function upload(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    take(input.files);
    input.value = "";
  }
</script>

<svelte:window onpaste={paste} />

<header class="place">
  {#if crumbs}<div class="crumbs">{crumbs}</div>{/if}
  <h1>{place.name}</h1>
  <button
    class="picture"
    class:dropping
    style:background-image={pictureUrl ? `url("${pictureUrl}")` : null}
    title="Click to upload, drop a picture here, or paste one (Ctrl+V)"
    onclick={() => picker?.click()}
    ondragover={(e) => (e.preventDefault(), (dropping = true))}
    ondragleave={() => (dropping = false)}
    ondrop={(e) => (e.preventDefault(), (dropping = false), take(e.dataTransfer?.files))}
  >
    {#if !pictureUrl}
      <LucideIcon name={category(place.category).icon} size={36} />
      <span>Click, drop or paste a picture</span>
    {:else}
      <span class="change"><Icon name="plus" size={14} /> New picture</span>
    {/if}
  </button>
  <input bind:this={picker} type="file" accept="image/*" hidden onchange={upload} />

  <dl class="info">
    <dt><label for="{path}-category">Kind</label></dt>
    <dd>
      <select
        id="{path}-category"
        value={place.category}
        onchange={(e) => saveField(path, "category", (e.currentTarget as HTMLSelectElement).value)}
      >
        {#each PLACE_CATEGORIES as option (option.id)}
          <option value={option.id}>{option.label}</option>
        {/each}
      </select>
    </dd>
    <dt><label for="{path}-address">Address</label></dt>
    <dd class="with-button">
      <input
        id="{path}-address"
        value={place.address}
        placeholder="Street, number, town"
        onchange={(e) => edit("address", e)}
        onkeydown={fieldKey}
      />
      <button class="ghost" title="Find this address on the map" disabled={finding} onclick={find}>
        <LucideIcon name="search" size={14} />
      </button>
    </dd>
    <dt><label for="{path}-location">Location</label></dt>
    <dd>
      <input
        id="{path}-location"
        value={place.location ? formatLatLng(place.location) : ""}
        placeholder="Coordinates, or paste a Google Maps link"
        onchange={editLocation}
        onkeydown={fieldKey}
      />
    </dd>
    <dt><label for="{path}-trip">Getting there</label></dt>
    <dd>
      <input
        id="{path}-trip"
        value={content.match(/^trip:\s*(.*)$/m)?.[1]?.trim() ?? ""}
        placeholder="From home: bus 50m, car 15m…"
        onchange={editTrip}
        onkeydown={fieldKey}
      />
    </dd>
  </dl>
  <div class="actions">
    <button disabled={!place.location} onclick={() => mapFocus.show(path)}>
      <LucideIcon name="map" size={14} /> Show on map
    </button>
    <button
      disabled={!place.location}
      onclick={() => place.location && openExternal(directionsUrl(place.location))}
    >
      <LucideIcon name="navigation" size={14} /> Directions
    </button>
  </div>
</header>

<style>
  .place {
    display: grid;
    grid-template-columns: 1fr minmax(12rem, 18rem);
    grid-template-areas:
      "crumbs crumbs"
      "title picture"
      "info picture"
      "actions picture";
    grid-template-rows: auto auto auto 1fr;
    gap: 0 2rem;
    padding: 1rem 0 1.25rem;
    border-bottom: 1px solid var(--line);
    margin-bottom: 0.75rem;
  }
  .crumbs {
    grid-area: crumbs;
    font-size: 0.8rem;
    color: var(--muted);
  }
  h1 {
    grid-area: title;
    margin: 0.1rem 0 0.8rem;
    font-size: 1.9rem;
    letter-spacing: -0.01em;
  }
  .picture {
    grid-area: picture;
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0;
    border: 1px dashed var(--line);
    border-radius: var(--radius);
    background: var(--panel-2) center / cover no-repeat;
    color: var(--muted);
    overflow: hidden;
  }
  .picture[style] {
    border-style: solid;
  }
  .picture.dropping {
    border: 2px dashed var(--accent);
  }
  .picture span {
    max-width: 80%;
    font-size: 0.85rem;
    text-align: center;
  }
  .change {
    position: absolute;
    right: 0.6rem;
    bottom: 0.6rem;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.3rem 0.65rem;
    border-radius: 999px;
    color: var(--text);
    background: color-mix(in srgb, var(--bg) 75%, transparent);
    opacity: 0;
    transition: opacity var(--quick);
  }
  .picture:hover .change {
    opacity: 1;
  }
  .info {
    grid-area: info;
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 0.35rem 1rem;
    max-width: 32rem;
    margin: 0;
  }
  dt {
    font-size: 0.82rem;
    color: var(--muted);
  }
  dd {
    margin: 0;
  }
  dd input,
  dd select {
    width: 100%;
    background: transparent;
    border-color: transparent;
    padding: 0.4rem 0.55rem;
  }
  dd input:hover,
  dd input:focus,
  dd select:hover {
    background: var(--panel-2);
  }
  .with-button {
    display: flex;
    gap: 0.25rem;
  }
  .with-button button {
    padding: 0.35rem 0.5rem;
  }
  .actions {
    grid-area: actions;
    display: flex;
    gap: 0.5rem;
    margin-top: 0.9rem;
    align-self: start;
  }
  .actions button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  @container (max-width: 36rem) {
    .place {
      grid-template-columns: 1fr;
      grid-template-areas: "crumbs" "title" "picture" "info" "actions";
    }
    .picture {
      max-width: 18rem;
      margin-bottom: 0.8rem;
    }
  }
</style>
