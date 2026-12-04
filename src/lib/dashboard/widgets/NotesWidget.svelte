<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";

  const notes = $derived(noteIndex.notes.filter((n) => !n.path.startsWith("Diary/")));
</script>

<ul>
  {#each notes as note (note.path)}
    <li><button class="ghost" onclick={() => app.open(note.path)}>{note.title}</button></li>
  {/each}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow: auto;
    height: 100%;
  }
  button {
    width: 100%;
    text-align: left;
    padding: 0.3rem 0.2rem;
  }
</style>
