<script lang="ts">
  import { notify } from "../ui/notify.svelte";
  import { openExternal } from "../app/external";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { searchAddress } from "../places/geocode";
  import { mapFocus } from "../places/mapFocus.svelte";
  import {
    PLACE_CATEGORIES,
    directionsUrl,
    formatLatLng,
    parseLatLng,
    parseTrip,
    readPlace,
  } from "../places/places";
  import { saveField } from "./contactStore";

  /** What kind of place it is, where, and how you get there. */
  let { path, content }: { path: string; content: string } = $props();

  const place = $derived(readPlace(path, content));
  let finding = $state(false);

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
</script>

<dl class="props">
  <dt><label for="pl-category">Kind</label></dt>
  <dd>
    <select
      id="pl-category"
      value={place.category}
      onchange={(e) => saveField(path, "category", e.currentTarget.value)}
    >
      {#each PLACE_CATEGORIES as option (option.id)}
        <option value={option.id}>{option.label}</option>
      {/each}
    </select>
  </dd>
  <dt><label for="pl-address">Address</label></dt>
  <dd>
    <input
      id="pl-address"
      value={place.address}
      placeholder="Street, number, town"
      onchange={(e) => edit("address", e)}
    />
    <button class="ghost icon" title="Find it on the map" disabled={finding} onclick={find}>
      <LucideIcon name="search" />
    </button>
  </dd>
  <dt><label for="pl-location">Location</label></dt>
  <dd>
    <input
      id="pl-location"
      value={place.location ? formatLatLng(place.location) : ""}
      placeholder="Paste a map link or coordinates"
      onchange={editLocation}
    />
  </dd>
  <dt><label for="pl-trip">Trip</label></dt>
  <dd>
    <input
      id="pl-trip"
      value={content.match(/^trip:\s*(.*)$/m)?.[1]?.trim() ?? ""}
      placeholder="From home: bus 50m, car 15m"
      onchange={editTrip}
    />
  </dd>
</dl>
{#if place.location}
  <div class="actions">
    <button onclick={() => mapFocus.show(path)}>
      <LucideIcon name="map" /> Show on the map
    </button>
    <button
      class="ghost"
      onclick={() => place.location && openExternal(directionsUrl(place.location))}
    >
      <LucideIcon name="navigation" /> Directions
    </button>
  </div>
{/if}

<style>
  .actions {
    margin-top: 12px;
  }
</style>
