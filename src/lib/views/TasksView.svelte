<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { appendTask, findTasks, toggleTaskLine, type Task } from "../vault/tasks";

  let draft = $state("");
  let showDone = $state(false);

  const tasks = $derived(noteIndex.notes.flatMap(findTasks).filter((t) => showDone || !t.done));
  const groups = $derived(
    Object.entries(Object.groupBy(tasks, (t) => t.path) as Record<string, Task[]>),
  );

  async function toggle(task: Task) {
    const content = await app.vault!.read(task.path);
    await app.vault!.save(task.path, toggleTaskLine(content, task.line));
    await noteIndex.reload();
  }

  /** New tasks go to today's diary, so you can see when you added them. */
  async function add(event: SubmitEvent) {
    event.preventDefault();
    if (!draft.trim() || !app.vault) return;
    const path = await app.vault.openDaily(new Date());
    await app.vault.save(path, appendTask(await app.vault.read(path), draft.trim()));
    draft = "";
    await noteIndex.reload();
  }
</script>

<section class="tasks">
  <header>
    <h1>Tasks</h1>
    <label><input type="checkbox" bind:checked={showDone} /> Show done</label>
  </header>
  <form onsubmit={add}><input placeholder="Add a task to today…" bind:value={draft} /></form>
  {#each groups as [path, items] (path)}
    <h2>
      <button class="ghost" onclick={() => app.open(path)}>{path.replace(/\.md$/, "")}</button>
    </h2>
    <ul>
      {#each items as task (task.line)}
        <li class:done={task.done}>
          <label>
            <input type="checkbox" checked={task.done} onchange={() => toggle(task)} />
            {task.text}
          </label>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="muted">No tasks. Write "- [ ] something" in any note.</p>
  {/each}
</section>

<style>
  /* Full width so the scrollbar sits at the window edge; the padding centres a 46rem column. */
  .tasks {
    padding: 1.5rem max(2rem, calc((100% - 46rem) / 2));
    overflow: auto;
    height: 100%;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  form input {
    width: 100%;
  }
  h2 {
    font-size: 0.85rem;
    margin: 1.4rem 0 0.3rem;
  }
  h2 button {
    color: var(--muted);
    padding: 0;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  li label {
    display: flex;
    gap: 0.6rem;
    padding: 0.35rem 0;
  }
  li.done {
    color: var(--muted);
    text-decoration: line-through;
  }
  input[type="checkbox"] {
    accent-color: var(--accent);
  }
</style>
