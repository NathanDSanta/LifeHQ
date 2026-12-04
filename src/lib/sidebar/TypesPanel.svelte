<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import { notesByType } from "./types";

  let filter = $state<string | null>(null);
  let query = $state("");

  const groups = $derived(notesByType(noteIndex.notes));
  const shown = $derived(
    groups
      .filter((g) => !filter || g.type === filter)
      .map((g) => ({
        ...g,
        notes: g.notes.filter((n) => n.title.toLowerCase().includes(query.toLowerCase())),
      }))
      .filter((g) => g.notes.length),
  );
</script>

<div class="chips">
  <button class="chip" class:on={!filter} onclick={() => (filter = null)}>All</button>
  {#each groups as g (g.type)}
    <button class="chip" class:on={filter === g.type} onclick={() => (filter = g.type)}>
      {g.type} <span class="muted">{g.notes.length}</span>
    </button>
  {/each}
</div>
<input class="filter" placeholder="Filter by name" bind:value={query} />

{#each shown as g (g.type)}
  <h3>{g.type}</h3>
  {#each g.notes as note (note.path)}
    <button
      class="ghost note"
      class:active={workspace.activePath === note.path}
      title={note.path}
      onclick={() => app.open(note.path)}
    >
      {note.title}
    </button>
  {/each}
{:else}
  <p class="muted">No notes match.</p>
{/each}

<style>
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    padding: 0.2rem 0.3rem 0.5rem;
  }
  .chip {
    font-size: 0.75rem;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
  }
  .chip.on {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }
  .chip.on .muted {
    color: inherit;
  }
  .filter {
    width: calc(100% - 0.6rem);
    margin: 0 0.3rem 0.4rem;
    font-size: 0.85rem;
  }
  h3 {
    margin: 0.7rem 0.5rem 0.2rem;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .note {
    display: block;
    width: 100%;
    text-align: left;
    padding: 0.25rem 0.6rem;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .note.active {
    color: var(--text);
    background: var(--panel-2);
  }
  p {
    padding: 0 0.5rem;
  }
</style>
