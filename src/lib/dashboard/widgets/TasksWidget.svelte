<script lang="ts">
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { taskTitle } from "../../planner/items";
  import { changeNote, taskMenu } from "../../planner/taskMenu";
  import { contextMenu } from "../../ui/menu.svelte";
  import { ease } from "../../ui/motion";
  import { dayLabel } from "../../vault/daily";
  import { plainLinks } from "../../vault/links";
  import { slide } from "svelte/transition";
  import { findTasks, toggleTaskLine, type Task } from "../../vault/tasks";

  const open = $derived(
    noteIndex.notes
      .flatMap(findTasks)
      .filter((t) => !t.done)
      .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999")),
  );

  const toggle = (task: Task) =>
    changeNote(task.path, (content) => toggleTaskLine(content, task.line));
</script>

<ul>
  {#each open as task (task.path + task.line)}
    <li
      out:slide={{ duration: 260, delay: 300, easing: ease }}
      oncontextmenu={(e) => contextMenu.show(e, taskMenu(task))}
    >
      <label>
        <input type="checkbox" onchange={() => toggle(task)} />
        <span class="title">{plainLinks(taskTitle(task.text))}</span>
        {#if task.due}<span class="muted small">{dayLabel(task.due)}</span>{/if}
      </label>
    </li>
  {:else}
    <li class="muted">Nothing to do.</li>
  {/each}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  label {
    display: flex;
    gap: 10px;
    align-items: center;
    min-height: 32px;
    cursor: pointer;
  }
  .title {
    flex: 1;
  }
</style>
