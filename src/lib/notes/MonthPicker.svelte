<script lang="ts">
  import { noteIndex } from "../app/noteIndex.svelte";
  import { shiftAnchor, viewDays, viewTitle } from "../dashboard/calendar";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { isoDate } from "../vault/daily";
  import { diaryDay } from "../vault/tasks";

  /** A month to pick a day from; days with something written have a dot. */
  let { date, onpick }: { date: Date; onpick: (day: Date) => void } = $props();

  // svelte-ignore state_referenced_locally
  let anchor = $state(date);
  const days = $derived(viewDays("month", anchor));
  const written = $derived(new Set(noteIndex.notes.flatMap((n) => diaryDay(n.path) ?? [])));
  const today = isoDate(new Date());
</script>

<div class="head">
  <button class="link name" title="Go to today" onclick={() => onpick(new Date())}>
    {viewTitle("month", anchor)}
  </button>
  <button
    class="ghost icon"
    aria-label="Previous month"
    onclick={() => (anchor = shiftAnchor("month", anchor, -1))}
  >
    <LucideIcon name="chevron-left" />
  </button>
  <button
    class="ghost icon"
    aria-label="Next month"
    onclick={() => (anchor = shiftAnchor("month", anchor, 1))}
  >
    <LucideIcon name="chevron-right" />
  </button>
</div>
<div class="grid">
  {#each days.slice(0, 7) as day (day.getDay())}
    <span class="muted">{day.toLocaleDateString(undefined, { weekday: "narrow" })}</span>
  {/each}
  {#each days as day (day.getTime())}
    {@const iso = isoDate(day)}
    <button
      class="ghost"
      class:other={day.getMonth() !== anchor.getMonth()}
      class:today={iso === today}
      class:on={iso === isoDate(date)}
      class:written={written.has(iso)}
      onclick={() => onpick(day)}
    >
      {day.getDate()}
    </button>
  {/each}
</div>

<style>
  .head {
    display: flex;
    align-items: center;
    margin: -4px -4px 8px 6px;
  }
  .name {
    margin-right: auto;
    color: var(--text);
    font-weight: 500;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    text-align: center;
  }
  .grid span {
    font-size: 12px;
  }
  .grid button {
    position: relative;
    padding: 0;
  }
  .other {
    opacity: 0.45;
  }
  .today {
    color: var(--accent);
    font-weight: 500;
  }
  .on {
    background: var(--panel-2);
    color: var(--text);
  }
  .written::after {
    content: "";
    position: absolute;
    bottom: 4px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--muted);
  }
</style>
