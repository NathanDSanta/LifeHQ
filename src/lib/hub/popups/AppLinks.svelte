<script lang="ts">
  /** Shortcuts from the room into the app. */
  let { target, open }: { target: string; open: (target: string) => void } = $props();

  const PLACES = [
    { id: "dashboard", label: "Dashboard" },
    { id: "diary", label: "Today's diary" },
    { id: "tasks", label: "Tasks" },
    { id: "notes", label: "Notes" },
    { id: "music", label: "Music" },
    { id: "settings", label: "Settings" },
  ];
</script>

<div class="links">
  {#each PLACES as place (place.id)}
    <button class:main={place.id === target} onclick={() => open(place.id)}>{place.label}</button>
  {/each}
</div>

<style>
  .links {
    height: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.6rem;
    padding: 1rem;
    align-content: center;
  }
  button {
    padding: 1.2rem 0.6rem;
    background: transparent;
    border: 1px solid color-mix(in srgb, var(--hl) 35%, transparent);
    color: var(--fg);
    border-radius: 12px;
  }
  button:hover,
  button.main {
    border-color: var(--hl);
    color: var(--hl);
  }
</style>
