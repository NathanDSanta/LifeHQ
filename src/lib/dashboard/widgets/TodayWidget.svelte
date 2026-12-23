<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { taskTitle } from "../../planner/items";
  import { dailyPath } from "../../vault/daily";
  import { addDiaryEntry, diaryEntries } from "../../vault/diary";
  import { plainLinks } from "../../vault/links";

  const pretty = (text: string) =>
    plainLinks(text).replace(/^- \[.\] (.*)$/gm, (_, task: string) =>
      taskTitle(task.replace(/📅\s*\S+/u, "")),
    );

  const entries = $derived.by(() => {
    const today = dailyPath(new Date());
    return diaryEntries(noteIndex.notes.find((n) => n.path === today)?.content ?? "");
  });
  let draft = $state("");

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
      <li><span class="time">{entry.time}</span><span>{pretty(entry.text)}</span></li>
    {:else}
      <li class="muted">Nothing written yet today.</li>
    {/each}
  </ul>
  <form onsubmit={add}>
    <input placeholder="Write something" bind:value={draft} />
  </form>
</div>

<style>
  .today {
    display: flex;
    flex-direction: column;
    height: 100%;
    gap: 8px;
  }
  ul {
    flex: 1;
    overflow: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: 12px;
    padding: 6px 0;
    white-space: pre-line;
  }
  .time {
    flex: none;
    font-size: 13px;
    color: var(--muted);
  }
  input {
    width: 100%;
  }
</style>
