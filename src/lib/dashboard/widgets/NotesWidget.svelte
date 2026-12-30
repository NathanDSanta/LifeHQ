<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { DIARY_FOLDER } from "../../vault/dayNames.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";

  const notes = $derived(noteIndex.notes.filter((n) => !n.path.startsWith(`${DIARY_FOLDER}/`)));
</script>

<ul>
  {#each notes as note (note.path)}
    <li><button class="ghost" onclick={() => app.open(note.path)}>{note.title}</button></li>
  {/each}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0 -8px;
    padding: 0;
  }
  button {
    width: 100%;
    min-height: 28px;
    padding: 0 8px;
    justify-content: flex-start;
  }
</style>
