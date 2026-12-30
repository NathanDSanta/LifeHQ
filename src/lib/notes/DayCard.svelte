<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { taskTitle } from "../planner/items";
  import { planner } from "../planner/plannerStore.svelte";
  import { clockTime, isoDate } from "../vault/daily";
  import { diaryDay, findTasks } from "../vault/tasks";
  import Feelings from "./Feelings.svelte";
  import { isoWeek } from "./fields";

  /** A day at a glance: how it felt, what's on, what's planned, and what's due. */
  let { path, content }: { path: string; content: string } = $props();

  const iso = $derived(diaryDay(path)!);
  const on = (start: string) => isoDate(new Date(start)) === iso;
  const rows = $derived(
    [
      ...planner.fixed
        .filter((f) => !f.allDay && on(f.start))
        .map((f) => ({ ...f, kind: "event" })),
      ...(planner.plan?.blocks ?? []).filter((b) => on(b.start)),
    ].sort((a, b) => a.start.localeCompare(b.start)),
  );
  const due = $derived(noteIndex.notes.flatMap(findTasks).filter((t) => t.due === iso && !t.done));
</script>

<Feelings {path} {content} />
<h3>What was on</h3>
<dl>
  {#each rows as row (row.id)}
    <dt>{clockTime(new Date(row.start))}</dt>
    <dd class={row.kind}>{row.title}</dd>
  {:else}
    <dd class="wide muted">Nothing planned.</dd>
  {/each}
  {#each due as task (`${task.path}:${task.line}`)}
    <dt>Due</dt>
    <dd>
      <button class="link" onclick={() => app.open(task.path, task.line)}>
        {taskTitle(task.text)}
      </button>
    </dd>
  {/each}
</dl>
<p class="muted small">
  Week {isoWeek(new Date(`${iso}T12:00`))}
  <button class="link" onclick={() => app.go("planner")}>See the week</button>
</p>

<style>
  h3 {
    margin: 20px 0 8px;
  }
  dl {
    display: grid;
    grid-template-columns: 40px 1fr;
    gap: 6px 12px;
    margin: 0 0 12px;
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
  }
  dd button {
    color: var(--text);
    text-align: left;
  }
  .wide {
    grid-column: 1 / -1;
  }
  .task {
    color: var(--accent);
  }
  .hobby {
    color: var(--hobby);
  }
  .project {
    color: var(--project);
  }
  .trip,
  .ready {
    color: var(--muted);
  }
  p {
    display: flex;
    justify-content: space-between;
  }
</style>
