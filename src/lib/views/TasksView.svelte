<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { noteTitle } from "../fs/path";
  import Icon from "../ui/Icon.svelte";
  import { findTasks, groupTasks, toggleTaskLine, type Task } from "../vault/tasks";
  import { stateLabel } from "../projects/states";

  /**
   * Read-only: tasks are written in project notes and the diary. Here you only see
   * what is due and tick things off.
   */
  let showDone = $state(false);

  const groups = $derived(groupTasks(noteIndex.notes.flatMap(findTasks), new Date()));
  const sections = $derived([
    { title: "Overdue", tasks: groups.overdue, tone: "danger" },
    { title: "Today", tasks: groups.today, tone: "accent" },
    { title: "Upcoming", tasks: groups.upcoming, tone: "" },
    { title: "Someday", tasks: groups.other, tone: "" },
    ...(showDone ? [{ title: "Done", tasks: groups.done, tone: "" }] : []),
  ]);

  async function toggle(task: Task) {
    const content = await app.vault!.read(task.path);
    await app.vault!.save(task.path, toggleTaskLine(content, task.line));
    await noteIndex.reload();
  }
</script>

<section class="tasks">
  <header>
    <div>
      <h1>Tasks</h1>
      <p class="muted">
        Write tasks as <code>- [ ] something</code> in any note; add <code>📅 2026-12-24</code> for a
        due date.
      </p>
    </div>
    <label>
      <input type="checkbox" bind:checked={showDone} /> Show done ({groups.done.length})
    </label>
  </header>

  <div class="summary">
    <div class="stat today"><strong>{groups.today.length}</strong> today</div>
    <div class="stat danger"><strong>{groups.overdue.length}</strong> overdue</div>
    <div class="stat"><strong>{groups.upcoming.length}</strong> upcoming</div>
  </div>

  {#each sections as section (section.title)}
    {#if section.tasks.length}
      <h2 class={section.tone}>
        {section.title} <span class="muted">{section.tasks.length}</span>
      </h2>
      <ul>
        {#each section.tasks as task (task.path + task.line)}
          <li class:done={task.done}>
            <input
              type="checkbox"
              checked={task.done}
              aria-label="Done"
              onchange={() => toggle(task)}
            />
            <span class="text">{task.text}</span>
            {#if task.mark !== " " && !task.done}<span class="state">
                {stateLabel(task.mark)}
              </span>{/if}
            {#if task.due}<span class="due"><Icon name="calendar" size={13} />{task.due}</span>{/if}
            <button class="ghost source" onclick={() => app.open(task.path, task.line)}>
              {noteTitle(task.path)}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {/each}
  {#if !groups.today.length && !groups.overdue.length}
    <p class="muted empty">Nothing due today. Enjoy it.</p>
  {/if}
</section>

<style>
  .state {
    flex: none;
    padding: 0.05rem 0.5rem;
    border-radius: 999px;
    background: var(--panel-2);
    font-size: 0.76rem;
    color: var(--muted);
  }
  .tasks {
    padding: 1.5rem max(2rem, calc((100% - 46rem) / 2));
    overflow: auto;
    height: 100%;
  }
  header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }
  h1 {
    margin: 0;
  }
  header p {
    margin: 0.3rem 0 0;
    font-size: 0.85rem;
  }
  header label {
    white-space: nowrap;
    color: var(--muted);
  }
  .summary {
    display: flex;
    gap: 0.6rem;
    margin: 1.2rem 0 0.5rem;
  }
  .stat {
    flex: 1;
    padding: 0.7rem 0.9rem;
    border-radius: var(--radius-sm);
    background: var(--panel);
    border: 1px solid var(--line);
    color: var(--muted);
  }
  .stat strong {
    display: block;
    font-size: 1.5rem;
    color: var(--text);
  }
  .stat.today strong,
  h2.accent {
    color: var(--accent);
  }
  .stat.danger strong,
  h2.danger {
    color: var(--danger);
  }
  h2 {
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin: 1.4rem 0 0.3rem;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.35rem 0.2rem;
    border-bottom: 1px solid color-mix(in srgb, var(--line) 50%, transparent);
  }
  .text {
    flex: 1;
  }
  li.done .text {
    color: var(--muted);
    text-decoration: line-through;
  }
  .due {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .source {
    font-size: 0.8rem;
    color: var(--muted);
    padding: 0.1rem 0.4rem;
  }
  .source:hover {
    color: var(--accent);
  }
  input[type="checkbox"] {
    accent-color: var(--accent);
  }
  .empty {
    margin-top: 2rem;
    text-align: center;
  }
</style>
