<script lang="ts">
  import { slide } from "svelte/transition";
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { ui } from "../app/ui.svelte";
  import { noteTitle } from "../fs/path";
  import { keys } from "../keys/keys.svelte";
  import { NORMAL, priorityLabel, taskMeta, taskTitle } from "../planner/items";
  import { changeNote, taskMenu } from "../planner/taskMenu";
  import { stateLabel } from "../projects/states";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { ease } from "../ui/motion";
  import { dayLabel, isoDate } from "../vault/daily";
  import { formatDuration } from "../vault/duration";
  import { plainLinks } from "../vault/links";
  import { diaryDay, findTasks, groupTasks, toggleTaskLine, type Task } from "../vault/tasks";

  /**
   * Every task in every note, by when it is due. Tasks are lines in notes, so ticking one
   * here ticks it there.
   */
  let showDone = $state(false);
  /** Just ticked: they stay a moment, crossed out, before they leave. */
  let settling = $state<string[]>([]);

  const key = (t: Task) => `${t.path}:${t.line}`;
  const today = $derived(isoDate(new Date()));
  const groups = $derived(
    groupTasks(
      noteIndex.notes
        .flatMap(findTasks)
        .map((t) => (settling.includes(key(t)) ? { ...t, done: false } : t)),
      new Date(),
    ),
  );
  const sections = $derived(
    [
      { title: "Late", tasks: groups.overdue },
      { title: "Today", tasks: groups.today },
      { title: "Coming up", tasks: groups.upcoming },
      { title: "Someday", tasks: groups.other },
      { title: "Done", tasks: showDone ? groups.done.toReversed().slice(0, 100) : [] },
    ].filter((s) => s.tasks.length),
  );
  const open = $derived(groups.overdue.length + groups.today.length);

  async function toggle(task: Task) {
    const id = key(task);
    const ticking = !task.done && !settling.includes(id);
    if (ticking) {
      settling = [...settling, id];
      setTimeout(() => (settling = settling.filter((k) => k !== id)), 900);
    } else settling = settling.filter((k) => k !== id);
    await changeNote(task.path, (content) => toggleTaskLine(content, task.line));
  }

  /** "Friday", "2h", "High priority": what the task's signs say, in words. */
  function details(task: Task): string[] {
    const meta = taskMeta(task.text);
    return [
      task.mark !== " " && !/x/i.test(task.mark) ? stateLabel(task.mark) : "",
      task.due && task.due !== today ? dayLabel(task.due) : "",
      meta.on ? `Do ${dayLabel(meta.on).toLowerCase()}` : "",
      meta.minutes ? formatDuration(meta.minutes) : "",
      meta.priority !== NORMAL ? `${priorityLabel(meta.priority)} priority` : "",
      meta.skippable ? "Skippable" : "",
    ].filter(Boolean);
  }

  function source(path: string): string {
    const day = diaryDay(path);
    return day ? dayLabel(day) : noteTitle(path);
  }
</script>

<div class="view">
  <div class="page">
    <header class="view-head">
      <div>
        <h1>Tasks</h1>
        <p>{open ? `${open} to do today` : "Nothing left for today"}</p>
      </div>
      {#if groups.done.length}
        <button class="ghost" onclick={() => (showDone = !showDone)}>
          {showDone ? "Hide done" : "Show done"}
        </button>
      {/if}
    </header>

    <button class="add" onclick={() => (ui.quickAdd = "")}>
      <LucideIcon name="plus" />
      <span>Add a task</span>
      <kbd>{keys.hint("quickadd.open")}</kbd>
    </button>

    {#each sections as section (section.title)}
      <section transition:slide={{ duration: 240, easing: ease }}>
        <h3 class:late={section.title === "Late"}>{section.title}</h3>
        <ul>
          {#each section.tasks as task (key(task))}
            {@const ticked = task.done || settling.includes(key(task))}
            <li
              class:done={ticked}
              out:slide={{ duration: 260, easing: ease }}
              oncontextmenu={(e) => contextMenu.show(e, taskMenu(task))}
            >
              <input
                type="checkbox"
                checked={ticked}
                aria-label={taskTitle(task.text)}
                onchange={() => toggle(task)}
              />
              <button class="words" onclick={() => app.open(task.path, task.line)}>
                <span class="title">{plainLinks(taskTitle(task.text))}</span>
                {#each details(task) as detail, i (i)}
                  <span class="detail" class:late={section.title === "Late" && i === 0}>
                    {detail}
                  </span>
                {/each}
              </button>
              <span class="source">{source(task.path)}</span>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
</div>

<style>
  .page {
    max-width: 680px;
    margin: 0 auto;
  }
  .add {
    width: calc(100% + 24px);
    height: 40px;
    margin: 0 -12px 8px;
    padding: 0 12px;
    gap: 12px;
    justify-content: flex-start;
    background: none;
    color: var(--muted);
  }
  .add:hover:not(:disabled) {
    background: var(--panel-2);
    color: var(--text);
  }
  .add kbd {
    margin-left: auto;
    background: none;
    opacity: 0;
    transition: opacity var(--quick);
  }
  .add:hover kbd {
    opacity: 1;
  }
  section {
    padding-bottom: 24px;
  }
  h3 {
    margin-bottom: 4px;
    color: var(--muted);
  }
  .late {
    color: var(--danger) !important;
  }
  ul {
    margin: 0 -12px;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 40px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    transition: background-color var(--quick);
  }
  li:hover {
    background: color-mix(in srgb, var(--panel-2) 60%, transparent);
  }
  .words {
    display: block;
    flex: 1;
    min-width: 0;
    padding: 6px 0;
    background: none;
    text-align: left;
    font-size: 15px;
  }
  .words:hover:not(:disabled) {
    background: none;
  }
  .words:active:not(:disabled) {
    transform: none;
  }
  .title {
    text-decoration: line-through transparent;
    transition:
      color var(--move),
      text-decoration-color var(--move);
  }
  .done .title {
    color: var(--muted);
    text-decoration-color: currentColor;
  }
  .detail {
    margin-left: 10px;
    font-size: 13px;
    color: var(--muted);
  }
  .source {
    flex: none;
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    color: var(--muted);
    opacity: 0;
    transition: opacity var(--quick);
  }
  li:hover .source {
    opacity: 1;
  }
</style>
