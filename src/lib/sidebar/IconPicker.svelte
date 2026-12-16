<script lang="ts">
  import { tick } from "svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { NOTE_ICON_NAMES } from "../ui/icons/catalog";
  import { noteIcons } from "./icons.svelte";
  import { filterIcons } from "./noteIcons";

  /** A small grid of icons to dress a folder or note; opened by right-clicking it. */
  let query = $state("");
  let field = $state<HTMLInputElement>();
  const pick = $derived(noteIcons.picking);
  const shown = $derived(filterIcons(NOTE_ICON_NAMES, query));
  const current = $derived(pick ? noteIcons.chosen[pick.path] : undefined);

  $effect(() => {
    if (pick) {
      query = "";
      void tick().then(() => field?.focus());
    }
  });

  function choose(name: string | null) {
    if (pick) void noteIcons.set(pick.path, name);
    noteIcons.picking = null;
  }

  function key(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key === "Escape") noteIcons.picking = null;
    if (event.key === "Enter" && shown[0]) choose(shown[0]);
  }
</script>

{#if pick}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={() => (noteIcons.picking = null)}></div>
  <div
    class="picker"
    role="dialog"
    aria-label="Choose an icon"
    style:left="{pick.x}px"
    style:top="{pick.y}px"
  >
    <input bind:this={field} bind:value={query} placeholder="Search icons" onkeydown={key} />
    <div class="grid">
      {#each shown as name (name)}
        <button
          class="ghost"
          class:on={name === (current ?? pick.fallback)}
          title={name.replace(/-/g, " ")}
          onclick={() => choose(name)}
        >
          <LucideIcon {name} size={18} />
        </button>
      {:else}
        <p class="muted">No icon called that.</p>
      {/each}
    </div>
    {#if current}
      <button class="reset ghost" onclick={() => choose(null)}>Back to the default icon</button>
    {/if}
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 30;
  }
  .picker {
    position: fixed;
    z-index: 31;
    width: 17.5rem;
    padding: 0.5rem;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
  }
  input {
    width: 100%;
    margin-bottom: 0.4rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 0.15rem;
    max-height: 15rem;
    overflow: auto;
  }
  .grid button {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    padding: 0;
    border: none;
    color: var(--muted);
  }
  .grid button:hover {
    color: var(--text);
    background: var(--panel-2);
  }
  .grid button.on {
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, transparent);
  }
  p {
    grid-column: 1 / -1;
    margin: 0.5rem;
    font-size: 0.85rem;
  }
  .reset {
    width: 100%;
    margin-top: 0.4rem;
    font-size: 0.82rem;
    color: var(--muted);
  }
</style>
