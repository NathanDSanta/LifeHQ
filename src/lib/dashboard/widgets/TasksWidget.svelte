<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { findTasks, toggleTaskLine, type Task } from "../../vault/tasks";

  const open = $derived(noteIndex.notes.flatMap(findTasks).filter((t) => !t.done));

  async function toggle(task: Task) {
    if (!app.vault) return;
    const content = await app.vault.read(task.path);
    await app.vault.save(task.path, toggleTaskLine(content, task.line));
    await noteIndex.reload();
  }
</script>

<ul>
  {#each open as task (task.path + task.line)}
    <li>
      <label>
        <input type="checkbox" onchange={() => toggle(task)} />
        <span>{task.text}</span>
      </label>
    </li>
  {:else}
    <li class="muted">All done. Nice.</li>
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
  label {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
    padding: 0.25rem 0;
    cursor: pointer;
  }
  input {
    accent-color: var(--accent);
  }
</style>
