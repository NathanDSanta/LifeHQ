<script lang="ts">
  import { onMount } from "svelte";
  import { locateMe, searchPlaces, type Place, type Sky, type Weather } from "../sky/weather";

  /** The time, the date and the weather outside, plus where "outside" is. */
  let {
    place,
    weather,
    onPlace,
  }: { place: Place | null; weather: Weather | null; onPlace: (p: Place | null) => void } =
    $props();

  const ICONS: Record<Sky, string> = {
    clear: "☀️",
    partly: "⛅",
    cloudy: "☁️",
    fog: "🌫️",
    rain: "🌧️",
    snow: "❄️",
    storm: "⛈️",
  };

  let now = $state(new Date());
  let query = $state("");
  let found = $state<Place[]>([]);
  let note = $state("");

  onMount(() => {
    const timer = setInterval(() => (now = new Date()), 1000);
    return () => clearInterval(timer);
  });

  async function search(event: SubmitEvent) {
    event.preventDefault();
    found = await searchPlaces(query);
    note = found.length ? "" : "No places found (or you're offline).";
  }

  async function locate() {
    note = "Asking for your location…";
    const here = await locateMe();
    note = here ? "" : "Couldn't get your location. Search for your city instead.";
    if (here) onPlace(here);
  }

  function choose(p: Place) {
    onPlace(p);
    found = [];
    query = "";
  }
</script>

<div class="clock">
  <div class="time">{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
  <div class="date">
    {now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}
  </div>
  {#if place && weather}
    <div class="weather">
      {ICONS[weather.sky]}
      {Math.round(weather.temperature)}° · {place.name}
    </div>
  {:else if place}
    <div class="weather">{place.name} · weather unavailable offline</div>
  {:else}
    <div class="weather">The window follows your clock. Set a place for real weather.</div>
  {/if}

  <form onsubmit={search}>
    <input bind:value={query} placeholder="Search your city…" aria-label="City" />
    <button type="submit">Search</button>
    <button type="button" onclick={locate}>Use my location</button>
    {#if place}<button type="button" onclick={() => onPlace(null)}>Forget</button>{/if}
  </form>
  {#if note}<p class="note">{note}</p>{/if}
  {#each found as p (p.name + p.lat)}
    <button class="place" onclick={() => choose(p)}>{p.name}</button>
  {/each}
</div>

<style>
  .clock {
    height: 100%;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    padding: 1.2rem;
  }
  .time {
    font-family: var(--mono);
    font-size: 3.2rem;
    color: var(--hl);
  }
  .date {
    opacity: 0.8;
  }
  .weather {
    margin: 0.5rem 0 0.8rem;
    font-size: 1.05rem;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.4rem;
  }
  form input {
    min-width: 14rem;
  }
  form button,
  .place {
    background: transparent;
    border: 1px solid color-mix(in srgb, var(--hl) 40%, transparent);
    color: var(--fg);
    font-size: 0.85rem;
  }
  .place {
    min-width: 18rem;
  }
  .note {
    margin: 0.2rem;
    font-size: 0.82rem;
    opacity: 0.7;
  }
</style>
