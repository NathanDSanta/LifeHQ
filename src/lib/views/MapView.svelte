<script lang="ts">
  import { onMount } from "svelte";
  import type { Map as MapLibre, Marker } from "maplibre-gl";
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { openExternal } from "../app/external";
  import { notify } from "../ui/notify.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { dialog } from "../ui/dialog.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { iconSvg } from "../ui/icons/svg";
  import { imageUrl } from "../notes/vaultImages";
  import { addressAt, searchAddress, SEARCH_CREDIT, type Hit } from "../places/geocode";
  import { mapFocus } from "../places/mapFocus.svelte";
  import {
    category,
    directionsUrl,
    distanceKm,
    findPins,
    formatDistance,
    formatLatLng,
    nearby,
    newPlace,
    type LatLng,
    type Pin,
  } from "../places/places";

  /**
   * Every place in the vault on one map. Click a pin for a preview like Google Maps' (the
   * picture, the address, the first lines of the note, what's nearby); "Open note" opens
   * it. Search finds your places as you type and addresses when you press Enter.
   */
  const pins = $derived(findPins(noteIndex.notes));
  const home = $derived(pins.find((p) => p.category === "home") ?? null);

  let container = $state<HTMLDivElement>();
  let map: MapLibre | null = null;
  let lib: typeof import("maplibre-gl") | null = null;
  const markers = new Map<string, { marker: Marker; el: HTMLElement; key: string }>();
  let draft: Marker | null = null;
  let ready = $state(false);
  let failed = $state("");

  let selectedId = $state<string | null>(null);
  const selected = $derived(pins.find((p) => p.id === selectedId) ?? null);
  let picture = $state<string | null>(null);

  let query = $state("");
  let hits = $state<Hit[]>([]);
  let searching = $state(false);
  let searched = $state("");
  /** An address found or a spot right-clicked, not a place yet. */
  let spot = $state<{ location: LatLng; name: string; address: string; kind: string } | null>(null);

  const matches = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return pins.filter((p) => `${p.name} ${p.address}`.toLowerCase().includes(q)).slice(0, 8);
  });

  const VIEW_KEY = "lifehq.map.view";
  const styleUrl = (theme: string) =>
    `https://tiles.openfreemap.org/styles/${theme === "light" ? "positron" : "dark"}`;

  onMount(() => {
    let gone = false;
    void (async () => {
      try {
        // The map library is big: it loads only when the map is opened.
        const [loaded, worker] = await Promise.all([
          import("maplibre-gl"),
          import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
          import("maplibre-gl/dist/maplibre-gl.css"),
        ]);
        if (gone || !container) return;
        lib = loaded;
        lib.setWorkerUrl(worker.default);
        const view = savedView();
        map = new lib.Map({
          container,
          style: shownStyle,
          center: view?.center ?? [2.82, 41.98],
          zoom: view?.zoom ?? 3,
          attributionControl: { compact: true },
        });
        map.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
        map.on("contextmenu", (e) =>
          spotMenu(e.originalEvent, { lat: e.lngLat.lat, lng: e.lngLat.lng }),
        );
        map.on("moveend", saveView);
        map.on("load", () => {
          ready = true;
          if (!view && !mapFocus.pin) fitAll();
        });
      } catch (error) {
        failed = String(error);
      }
    })();
    return () => {
      gone = true;
      map?.remove();
      map = null;
      markers.clear();
    };
  });

  // Light and dark maps follow the app's theme.
  let shownStyle = styleUrl(app.settings.theme);
  $effect(() => {
    const url = styleUrl(app.settings.theme);
    if (!ready || url === shownStyle) return;
    shownStyle = url;
    map?.setStyle(url);
  });

  // Pins follow the notes: new places appear, moved ones move, deleted ones go.
  $effect(() => {
    if (!ready || !map || !lib) return;
    const seen = new Set<string>();
    for (const pin of pins) {
      seen.add(pin.id);
      const key = `${pin.location.lat},${pin.location.lng},${pin.category},${pin.name}`;
      const known = markers.get(pin.id);
      if (known?.key === key) continue;
      known?.marker.remove();
      const el = pinElement(pin);
      const marker = new lib.Marker({ element: el, anchor: "bottom" })
        .setLngLat([pin.location.lng, pin.location.lat])
        .addTo(map);
      markers.set(pin.id, { marker, el, key });
    }
    for (const [id, known] of markers) {
      if (!seen.has(id)) {
        known.marker.remove();
        markers.delete(id);
      }
    }
    for (const [id, known] of markers) known.el.classList.toggle("selected", id === selectedId);
  });

  // "Show on map" from a place note.
  $effect(() => {
    const id = mapFocus.pin;
    if (!id || !ready) return;
    mapFocus.pin = null;
    const pin = pins.find((p) => p.id === id);
    if (pin) select(pin, true);
    else notify.show("Give this place a location first", "warn");
  });

  $effect(() => {
    const pic = selected?.picture;
    picture = null;
    if (pic) void imageUrl(pic).then((url) => (picture = url));
  });

  function pinElement(pin: Pin): HTMLElement {
    // The map moves the outer element itself, so the pin's own shape goes on an inner one.
    const el = document.createElement("button");
    el.className = `pin ${pin.line === undefined ? "" : "spot"} ${pin.category === "home" ? "home" : ""}`;
    el.title = pin.name;
    el.innerHTML = `<span class="drop">${iconSvg(category(pin.category).icon, pin.line === undefined ? 15 : 12)}</span>`;
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      select(pin, false);
    });
    el.addEventListener("contextmenu", (event) =>
      contextMenu.show(event, [
        { label: "Open note", icon: "file-text", run: () => app.open(pin.path, pin.line) },
        {
          label: "Directions",
          icon: "navigation",
          run: () => openExternal(directionsUrl(pin.location)),
        },
        {
          label: "Copy coordinates",
          icon: "copy",
          run: () => copy(formatLatLng(pin.location)),
        },
      ]),
    );
    return el;
  }

  function select(pin: Pin, fly: boolean) {
    selectedId = pin.id;
    spot = null;
    draft?.remove();
    if (fly) map?.flyTo({ center: [pin.location.lng, pin.location.lat], zoom: 16, speed: 1.6 });
  }

  function fitAll() {
    if (!map || !lib || !pins.length) return;
    const bounds = new lib.LngLatBounds();
    for (const pin of pins) bounds.extend([pin.location.lng, pin.location.lat]);
    map.fitBounds(bounds, { padding: 80, maxZoom: 15, duration: 0 });
  }

  function savedView(): { center: [number, number]; zoom: number } | null {
    try {
      return JSON.parse(localStorage.getItem(VIEW_KEY) ?? "null");
    } catch {
      return null;
    }
  }

  function saveView() {
    if (!map) return;
    const c = map.getCenter();
    try {
      localStorage.setItem(
        VIEW_KEY,
        JSON.stringify({ center: [c.lng, c.lat], zoom: map.getZoom() }),
      );
    } catch {
      // A private window may refuse storage: the map just opens on your places next time.
    }
  }

  /** Enter searches addresses; typing only filters your own places. */
  async function searchKey(event: KeyboardEvent) {
    if (event.key === "Escape") {
      query = "";
      hits = [];
      (event.currentTarget as HTMLInputElement).blur();
    }
    if (event.key !== "Enter" || !query.trim()) return;
    if (matches.length === 1 && !event.ctrlKey) return select(matches[0], true);
    searching = true;
    searched = query.trim();
    try {
      hits = await searchAddress(searched);
    } catch (error) {
      notify.show(String(error), "error");
    } finally {
      searching = false;
    }
  }

  function showSpot(next: { location: LatLng; name: string; address: string; kind: string }) {
    selectedId = null;
    spot = next;
    draft?.remove();
    if (!map || !lib) return;
    const el = document.createElement("div");
    el.className = "pin draft";
    el.innerHTML = `<span class="drop">${iconSvg("map-pin", 15)}</span>`;
    draft = new lib.Marker({ element: el, anchor: "bottom" })
      .setLngLat([next.location.lng, next.location.lat])
      .addTo(map);
    map.flyTo({ center: [next.location.lng, next.location.lat], zoom: 16, speed: 1.6 });
  }

  function pickHit(hit: Hit) {
    showSpot({
      location: { lat: hit.lat, lng: hit.lng },
      name: hit.name,
      address: hit.address,
      kind: hit.kind,
    });
  }

  function spotMenu(event: MouseEvent, location: LatLng) {
    contextMenu.show(event, [
      {
        label: "New place here…",
        icon: "map-pin",
        run: () => void newPlaceAt(location),
      },
      {
        label: "Copy coordinates",
        icon: "copy",
        run: () => void navigator.clipboard.writeText(formatLatLng(location)),
      },
    ]);
  }

  async function newPlaceAt(location: LatLng) {
    const found = await addressAt(location).catch(() => null);
    showSpot({
      location,
      name: found?.name ?? "",
      address: found?.address ?? "",
      kind: found?.kind ?? "",
    });
    await addPlace();
  }

  /** OpenStreetMap's kind of place, as one of ours. */
  function guessCategory(kind: string): string {
    const k = kind.toLowerCase();
    if (/universit|college|school/.test(k)) return "uni";
    if (/church|cathedral|chapel|place_of_worship|monastery/.test(k)) return "church";
    if (/restaurant|fast_food|food_court|pub|bar/.test(k)) return "restaurant";
    if (/cafe|coffee|bakery/.test(k)) return "cafe";
    if (/gym|fitness|sports|stadium|swimming/.test(k)) return "gym";
    if (/park|garden|forest|beach|peak|viewpoint/.test(k)) return "park";
    if (/hospital|clinic|doctor|dentist|pharmacy/.test(k)) return "health";
    if (/shop|supermarket|mall|marketplace|convenience/.test(k)) return "shop";
    if (/office|company|industrial/.test(k)) return "work";
    return "other";
  }

  /** Makes a place note for the spot being shown, and opens its preview. */
  async function addPlace() {
    if (!spot || !app.vault) return;
    const name = await dialog.prompt({
      title: "New place",
      value: spot.name,
      placeholder: "Name",
      confirm: "Add",
    });
    if (!name?.trim()) return;
    const { path, content } = newPlace({
      name,
      category: guessCategory(spot.kind),
      address: spot.address,
      location: spot.location,
    });
    if (await app.fileStore?.exists(path)) {
      return notify.show(`There is already a place called ${name.trim()}`, "warn");
    }
    await app.vault.save(path, content);
    await noteIndex.reload();
    app.changed();
    spot = null;
    draft?.remove();
    hits = [];
    query = "";
    selectedId = path;
  }

  function distanceFromHome(pin: Pin): string {
    if (!home || home.id === pin.id) return "";
    return `${formatDistance(distanceKm(home.location, pin.location))} from home`;
  }

  function copy(text: string) {
    void navigator.clipboard.writeText(text).then(() => notify.show("Copied", "info"));
  }
</script>

<div class="map-page">
  <div class="canvas" bind:this={container}></div>

  {#if failed}
    <p class="failed">The map couldn't load: {failed}</p>
  {/if}

  <aside class="panel float">
    {#if selected}
      <article class="preview">
        <div class="cover" class:empty={!picture}>
          {#if picture}<img src={picture} alt="" />{:else}
            <LucideIcon name={category(selected.category).icon} size={34} />
          {/if}
          <button class="icon close" title="Close (Esc)" onclick={() => (selectedId = null)}>
            <LucideIcon name="x" size={15} />
          </button>
        </div>
        <div class="body">
          <h2>{selected.name}</h2>
          <p class="meta">
            <LucideIcon name={category(selected.category).icon} size={13} />
            {selected.line === undefined ? category(selected.category).label : "In a note"}
            {#if distanceFromHome(selected)}<span>· {distanceFromHome(selected)}</span>{/if}
          </p>
          <div class="actions">
            <button class="primary" onclick={() => app.open(selected!.path, selected!.line)}>
              Open note
            </button>
            <button class="ghost" onclick={() => openExternal(directionsUrl(selected!.location))}>
              <LucideIcon name="navigation" size={14} /> Directions
            </button>
          </div>
          {#if selected.address}
            <p class="row"><LucideIcon name="map-pin" size={14} /> {selected.address}</p>
          {/if}
          {#if selected.excerpt}<p class="excerpt">{selected.excerpt}</p>{/if}
          {#if nearby(selected, pins).length}
            <h3>Nearby</h3>
            <ul class="list">
              {#each nearby(selected, pins).slice(0, 5) as near (near.pin.id)}
                <li>
                  <button class="ghost" onclick={() => select(near.pin, true)}>
                    <LucideIcon name={category(near.pin.category).icon} size={14} />
                    <span class="name">{near.pin.name}</span>
                    <span class="muted">{formatDistance(near.km)}</span>
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      </article>
    {:else}
      <div class="search">
        <LucideIcon name="search" size={15} />
        <input
          bind:value={query}
          onkeydown={searchKey}
          placeholder="Find a place or an address"
          spellcheck="false"
        />
        {#if searching}<span class="muted">…</span>{/if}
      </div>
      {#if spot}
        <article class="spot">
          <h2>{spot.name || "Dropped pin"}</h2>
          {#if spot.address}<p class="row">{spot.address}</p>{/if}
          <p class="muted small">{formatLatLng(spot.location)}</p>
          <div class="actions">
            <button class="primary" onclick={addPlace}> Add as a place </button>
            <button class="ghost" onclick={() => ((spot = null), draft?.remove())}>Cancel</button>
          </div>
        </article>
      {/if}
      {#if matches.length}
        <h3>Your places</h3>
        <ul class="list">
          {#each matches as pin (pin.id)}
            <li>
              <button class="ghost" onclick={() => select(pin, true)}>
                <LucideIcon name={category(pin.category).icon} size={14} />
                <span class="name">{pin.name}</span>
                <span class="muted">{pin.address.split(",")[0]}</span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
      {#if hits.length}
        <h3>Addresses</h3>
        <ul class="list">
          {#each hits as hit (hit.lat + "," + hit.lng)}
            <li>
              <button class="ghost" onclick={() => pickHit(hit)}>
                <LucideIcon name="map-pin" size={14} />
                <span class="name">{hit.name}</span>
                <span class="muted">{hit.address.split(",").slice(1, 3).join(",")}</span>
              </button>
            </li>
          {/each}
        </ul>
        <p class="credit">{SEARCH_CREDIT}</p>
      {:else if searched && !searching && query.trim() === searched}
        <p class="muted small">No address found for “{searched}”.</p>
      {/if}
      {#if !query && !spot}
        {#if !pins.length}
          <p class="muted small hint">Right-click the map to add your first place.</p>
        {/if}
      {/if}
    {/if}
  </aside>

  {#if pins.length}
    <button class="icon fit" title="Show all my places" onclick={fitAll}>
      <LucideIcon name="locate" size={16} />
    </button>
  {/if}
</div>

<svelte:window
  onkeydown={(e) => {
    if (e.key === "Escape" && selectedId && !dialog.current && !contextMenu.current)
      selectedId = null;
  }}
/>

<style>
  .map-page {
    position: relative;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border-radius: var(--radius) 0 0 0;
    background: var(--panel-2);
  }
  .canvas {
    position: absolute;
    inset: 0;
  }
  .failed {
    position: absolute;
    inset: auto 0 45% 0;
    text-align: center;
    color: var(--muted);
  }
  .panel {
    position: absolute;
    top: 16px;
    left: 16px;
    z-index: 2;
    display: flex;
    flex-direction: column;
    width: min(320px, calc(100% - 32px));
    max-height: calc(100% - 32px);
    padding: 6px;
    overflow: auto;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 10px;
    color: var(--muted);
  }
  .search input {
    flex: 1;
    min-width: 0;
    height: 36px;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
  }
  h3 {
    margin: 8px 10px 4px;
    color: var(--muted);
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .list button {
    display: flex;
    width: 100%;
    padding: 0 10px;
    gap: 10px;
    color: var(--muted);
  }
  .list .name {
    flex: 1;
    min-width: 0;
    text-align: left;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .list .muted {
    max-width: 45%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
  }
  .small {
    margin: 4px 10px 8px;
  }
  .credit {
    margin: 4px 10px;
    font-size: 12px;
    color: var(--muted);
  }
  .preview {
    margin: -6px;
  }
  .cover {
    position: relative;
    display: grid;
    place-items: center;
    height: 168px;
    overflow: hidden;
    color: var(--muted);
  }
  .cover.empty {
    height: 56px;
  }
  .cover.empty :global(> svg) {
    display: none;
  }
  .cover img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .close {
    position: absolute;
    top: 10px;
    right: 10px;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
  }
  .cover.empty + .body {
    margin-top: -56px;
    padding-right: 56px;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: -8px;
    color: var(--muted);
  }
  .body h3 {
    margin: 8px 0 -8px;
  }
  .body .list {
    margin: 0 -10px;
  }
  .row {
    display: flex;
    gap: 8px;
  }
  .row :global(svg) {
    flex: none;
    margin-top: 3px;
    color: var(--muted);
  }
  .excerpt {
    color: var(--soft);
  }
  .spot {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
  }
  .spot .small {
    margin: 0;
  }
  .fit {
    position: absolute;
    right: 10px;
    bottom: 120px;
    z-index: 2;
  }
  .map-page :global(.pin) {
    min-height: 0;
    padding: 0 0 4px;
    background: none;
    cursor: pointer;
    transition: none;
  }
  .map-page :global(.pin .drop) {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 2px solid var(--panel);
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    background: var(--accent);
    color: var(--on-accent);
    transition: transform var(--move);
  }
  .map-page :global(.pin .drop svg) {
    transform: rotate(45deg);
  }
  .map-page :global(.pin:hover .drop) {
    transform: rotate(-45deg) scale(1.1);
  }
  .map-page :global(.pin.home .drop) {
    background: var(--text);
    color: var(--bg);
  }
  .map-page :global(.pin.spot .drop) {
    width: 24px;
    height: 24px;
    padding: 0;
    background: color-mix(in srgb, var(--accent) 60%, var(--panel));
  }
  .map-page :global(.pin.draft .drop) {
    background: var(--danger);
  }
  .map-page :global(.pin.selected) {
    z-index: 3;
  }
  .map-page :global(.pin.selected .drop) {
    transform: rotate(-45deg) scale(1.25);
    box-shadow: 0 0 0 4px var(--accent-bg);
  }
  .map-page :global(.maplibregl-ctrl-group) {
    border-radius: 10px;
    background: var(--panel);
    box-shadow: 0 0 0 1px var(--line);
    overflow: hidden;
  }
  .map-page :global(.maplibregl-ctrl-group button) {
    border-radius: 0;
    background: none;
  }
  :global([data-theme="dark"]) .map-page :global(.maplibregl-ctrl-icon) {
    filter: invert(1);
  }
  .map-page :global(.maplibregl-ctrl-attrib) {
    font-size: 11px;
    background: color-mix(in srgb, var(--panel) 80%, transparent);
    color: var(--muted);
  }
  .map-page :global(.maplibregl-ctrl-attrib a) {
    color: inherit;
  }
  :global([data-theme="dark"]) .map-page :global(.maplibregl-ctrl-attrib-button) {
    filter: invert(1);
  }
</style>
