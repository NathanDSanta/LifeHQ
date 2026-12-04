<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import FileTree from "../ui/FileTree.svelte";
  import NoteEditor from "../ui/NoteEditor.svelte";
  import Icon from "../ui/Icon.svelte";

  let query = $state("");
  const results = $derived(
    query.trim()
      ? noteIndex.notes.filter((n) =>
          (n.title + n.content).toLowerCase().includes(query.toLowerCase()),
        )
      : [],
  );

  async function newNote() {
    const title = prompt("Name of the new note");
    if (!title || !app.vault) return;
    const path = await app.vault.createNote("", title);
    await noteIndex.reload();
    app.changed();
    app.open(path);
  }
</script>

<section class="notes">
  <aside>
    <div class="top">
      <input placeholder="Search notes" bind:value={query} />
      <button onclick={newNote} title="New note"><Icon name="plus" size={16} /></button>
    </div>
    {#if results.length}
      {#each results as note (note.path)}
        <button class="ghost result" onclick={() => app.open(note.path)}>{note.title}</button>
      {/each}
    {:else}
      <FileTree />
    {/if}
  </aside>
  <div class="main">
    {#if app.openNote}
      {#key app.openNote}<NoteEditor path={app.openNote} />{/key}
    {:else}
      <p class="muted empty">Pick a note on the left, or make a new one.</p>
    {/if}
  </div>
</section>

<style>
  .notes {
    display: grid;
    grid-template-columns: 17rem 1fr;
    height: 100%;
  }
  aside {
    border-right: 1px solid var(--line);
    padding: 1rem 0.5rem;
    overflow: auto;
  }
  .top {
    display: flex;
    gap: 0.4rem;
    margin-bottom: 0.6rem;
  }
  .top input {
    flex: 1;
    min-width: 0;
  }
  .result {
    display: block;
    width: 100%;
    text-align: left;
  }
  .main {
    padding: 1.5rem 2rem;
    overflow: hidden;
  }
  .empty {
    text-align: center;
    margin-top: 30vh;
  }
</style>
