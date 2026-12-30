<script lang="ts">
  import { fade } from "svelte/transition";
  import { app } from "../../app/state.svelte";
  import { viewDays } from "../../dashboard/calendar";
  import type { DayItem } from "../../planner/days";
  import { isoDate } from "../../vault/daily";

  /** A month: what's on each day, as much as fits. A day opens its week. */
  let {
    anchor,
    items,
    written,
    now,
    onweek,
  }: {
    anchor: Date;
    items: Map<string, DayItem[]>;
    /** Days with a diary note. */
    written: Set<string>;
    now: Date;
    onweek: (day: Date) => void;
  } = $props();

  const days = $derived(viewDays("month", anchor));
  let height = $state(600);
  /** Lines that fit under a day's number. */
  const room = $derived(Math.max(1, Math.floor((height / 6 - 40) / 20)));
</script>

<div class="month">
  <div class="names">
    {#each days.slice(0, 7) as day (day.getDay())}
      <span>{day.toLocaleDateString(undefined, { weekday: "short" })}</span>
    {/each}
  </div>
  {#key anchor.getFullYear() * 12 + anchor.getMonth()}
    <div class="grid" bind:clientHeight={height} in:fade={{ duration: 160 }}>
      {#each days as day (day.getTime())}
        {@const iso = isoDate(day)}
        {@const list = items.get(iso) ?? []}
        {@const shown = list.length > room ? list.slice(0, room - 1) : list}
        <div class="day" class:other={day.getMonth() !== anchor.getMonth()}>
          <button
            class="cover"
            aria-label="Week of {day.toLocaleDateString(undefined, { dateStyle: 'long' })}"
            onclick={() => onweek(day)}
          ></button>
          <button
            class="ghost number"
            class:today={day.toDateString() === now.toDateString()}
            class:written={written.has(iso)}
            title={written.has(iso) ? "Open its diary" : "Write in its diary"}
            onclick={() => app.openDay(day)}
          >
            {day.getDate()}
          </button>
          {#each shown as item (item.key)}
            <button
              class="item {item.kind}"
              class:done={item.done}
              title={[item.time, item.title].filter(Boolean).join(" ")}
              onclick={() => (item.path ? app.open(item.path, item.line) : onweek(day))}
            >
              {#if item.time}<span class="muted">{item.time}</span>{/if}
              {item.title}
            </button>
          {/each}
          {#if list.length > shown.length}
            <span class="more">{list.length - shown.length} more</span>
          {/if}
        </div>
      {/each}
    </div>
  {/key}
</div>

<style>
  .month {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding-bottom: 24px;
  }
  .names,
  .grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }
  .names span {
    padding: 0 8px 8px;
    font-size: 13px;
    color: var(--muted);
  }
  .grid {
    flex: 1;
    min-height: 480px;
    grid-template-rows: repeat(6, minmax(0, 1fr));
  }
  .day {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    padding: 4px;
    overflow: hidden;
    border-top: 1px solid var(--line);
  }
  .other {
    opacity: 0.45;
  }
  .cover {
    position: absolute;
    inset: 2px 0 1px;
    height: auto;
    border-radius: var(--radius-sm);
    background: none;
  }
  .cover:hover:not(:disabled) {
    background: color-mix(in srgb, var(--panel-2) 50%, transparent);
  }
  .cover:active:not(:disabled) {
    transform: none;
  }
  .number {
    position: relative;
    align-self: flex-start;
    min-width: 28px;
    height: 28px;
    min-height: 0;
    padding: 0 6px;
    font-variant-numeric: tabular-nums;
  }
  .today {
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 500;
  }
  .today:hover:not(:disabled) {
    background: var(--accent);
    color: var(--on-accent);
  }
  .written::after {
    content: "";
    position: absolute;
    bottom: 2px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.6;
  }
  .item {
    --hue: var(--accent);
    position: relative;
    display: block;
    height: 20px;
    min-height: 0;
    padding: 0 6px;
    border-radius: 4px;
    background: none;
    color: var(--hue);
    font-size: 12px;
    line-height: 20px;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .item.fixed {
    --hue: var(--soft);
  }
  .item.hobby {
    --hue: var(--hobby);
  }
  .item.project {
    --hue: var(--project);
  }
  .item.done {
    text-decoration: line-through;
    opacity: 0.6;
  }
  .more {
    padding: 0 6px;
    font-size: 12px;
    line-height: 20px;
    color: var(--muted);
    pointer-events: none;
  }
</style>
