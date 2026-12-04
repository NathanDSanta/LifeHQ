<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { addDiaryEntry, diaryEntries } from "../../vault/diary";
  import { plainLinks } from "../../vault/links";

  const pretty = (text: string) =>
    plainLinks(text)
      .replace(/^- \[ \] /gm, "☐ ")
      .replace(/^- \[x\] /gim, "☑ ");

  let entries = $state<{ time: string; text: string }[]>([]);
  let draft = $state("");

  $effect(() => {
    void noteIndex.notes;
    load();
  });

  async function load() {
    if (!app.vault) return;
    const path = await app.vault.openDaily(new Date());
    entries = diaryEntries(await app.vault.read(path));
  }

  async function add(event: SubmitEvent) {
    event.preventDefault();
    if (!draft.trim() || !app.vault) return;
    await addDiaryEntry(app.vault, draft.trim());
    draft = "";
    await noteIndex.reload();
  }
</script>

<div class="today">
  <ul>
    {#each entries as entry}
      <li><span class="time">{entry.time}</span> {pretty(entry.text)}</li>
    {:else}
      <li class="muted">No entries yet today.</li>
    {/each}
  </ul>
  <form onsubmit={add}>
    <input placeholder="Write an entry, Enter to stamp it" bind:value={draft} />
  </form>
</div>

<style>
  .today {
    display: flex;
    flex-direction: column;
    height: 100%;
    gap: 0.5rem;
  }
  ul {
    flex: 1;
    overflow: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: 0.3rem 0;
    border-bottom: 1px dashed var(--line);
    white-space: pre-line;
  }
  .time {
    font-family: var(--mono);
    color: var(--muted);
    margin-right: 0.4rem;
  }
  input {
    width: 100%;
  }
</style>
