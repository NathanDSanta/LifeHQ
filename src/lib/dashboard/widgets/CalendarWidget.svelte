<script lang="ts">
  import { app } from "../../app/state.svelte";
  import type { CalendarView } from "../../app/settings";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { isoDate } from "../../vault/daily";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import {
    eventsByDay,
    minutesOf,
    shiftAnchor,
    viewDays,
    viewTitle,
    type CalendarEvent,
  } from "../calendar";

  /** One calendar for everything: month, week, work week or a single day's timetable. */
  const VIEWS: { id: CalendarView; label: string }[] = [
    { id: "month", label: "Month" },
    { id: "week", label: "Week" },
    { id: "workweek", label: "Work week" },
    { id: "day", label: "Day" },
  ];
  const HOURS = Array.from({ length: 24 }, (_, h) => h);
  const HOUR_PX = 44;

  let anchor = $state(new Date());
  const view = $derived(app.settings.calendarView);
  const days = $derived(viewDays(view, anchor));
  const events = $derived(eventsByDay(noteIndex.notes, days));
  const today = isoDate(new Date());
  let scroller = $state<HTMLElement>();

  function setView(id: CalendarView) {
    app.updateSettings({ calendarView: id });
  }

  function showDay(day: Date) {
    anchor = day;
    setView("day");
  }

  const dayEvents = (day: Date) => events.get(isoDate(day)) ?? [];
  const timed = (day: Date) => dayEvents(day).filter((e) => e.time);
  const allDay = (day: Date) => dayEvents(day).filter((e) => !e.time);
  const top = (e: CalendarEvent) => (minutesOf(e.time!) / 60) * HOUR_PX;

  // Timetables open around 7:00 rather than midnight.
  $effect(() => {
    if (view !== "month" && scroller) scroller.scrollTop = 7 * HOUR_PX;
  });
</script>

<div class="cal">
  <div class="bar">
    <button
      class="ghost nav"
      onclick={() => (anchor = shiftAnchor(view, anchor, -1))}
      aria-label="Back"
    >
      <LucideIcon name="chevron-left" size={14} />
    </button>
    <button class="ghost nav" onclick={() => (anchor = new Date())}>Today</button>
    <button
      class="ghost nav"
      onclick={() => (anchor = shiftAnchor(view, anchor, 1))}
      aria-label="Forward"
    >
      <LucideIcon name="chevron-right" size={14} />
    </button>
    <strong class="title">{viewTitle(view, anchor)}</strong>
    <div class="switch" role="tablist">
      {#each VIEWS as v (v.id)}
        <button class="ghost" class:on={view === v.id} onclick={() => setView(v.id)}>
          {v.label}
        </button>
      {/each}
    </div>
  </div>

  {#if view === "month"}
    <div class="month">
      {#each ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as d (d)}<span class="head muted">
          {d}
        </span>{/each}
      {#each days as day (day.getTime())}
        <button
          class="ghost cell"
          class:other={day.getMonth() !== anchor.getMonth()}
          class:today={isoDate(day) === today}
          onclick={() => showDay(day)}
        >
          <span class="num">{day.getDate()}</span>
          {#each dayEvents(day).slice(0, 2) as e, i (i)}
            <span class="pill" class:task={!e.time}>{e.time ? `${e.time} ` : ""}{e.text}</span>
          {/each}
          {#if dayEvents(day).length > 2}<span class="more muted">
              +{dayEvents(day).length - 2}
            </span>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <div class="week" style:--cols={days.length}>
      <div class="corner"></div>
      {#each days as day (day.getTime())}
        <button
          class="ghost dayhead"
          class:today={isoDate(day) === today}
          onclick={() => app.openDay(day)}
        >
          <span class="muted">{day.toLocaleDateString(undefined, { weekday: "short" })}</span>
          <strong>{day.getDate()}</strong>
        </button>
      {/each}
      <div class="corner small muted">all day</div>
      {#each days as day (day.getTime())}
        <div class="allday">
          {#each allDay(day) as e, i (i)}
            <button class="ghost pill task" class:done={e.done} onclick={() => app.open(e.path)}>
              {e.text}
            </button>
          {/each}
        </div>
      {/each}
    </div>
    <div class="scroller" bind:this={scroller}>
      <div class="timetable" style:--cols={days.length} style:height="{24 * HOUR_PX}px">
        <div class="hours">
          {#each HOURS as h (h)}<span style:top="{h * HOUR_PX}px">
              {String(h).padStart(2, "0")}:00
            </span>{/each}
        </div>
        {#each days as day (day.getTime())}
          <div class="column" class:today={isoDate(day) === today}>
            {#each HOURS as h (h)}<div class="line" style:top="{h * HOUR_PX}px"></div>{/each}
            {#each timed(day) as e, i (i)}
              <button class="ghost event" style:top="{top(e)}px" onclick={() => app.open(e.path)}>
                <strong>{e.time}</strong>
                {e.text}
              </button>
            {/each}
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .cal {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }
  .nav {
    padding: 2px 6px;
    display: inline-flex;
    align-items: center;
  }
  .title {
    margin: 0 auto 0 6px;
  }
  .switch {
    display: flex;
    background: var(--panel-2);
    border-radius: var(--radius-sm);
    padding: 2px;
  }
  .switch button {
    padding: 2px 8px;
    min-height: 24px;
    font-size: 13px;
    color: var(--muted);
  }
  .switch button.on {
    background: var(--panel);
    color: var(--text);
  }
  .month {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    grid-template-rows: auto repeat(6, 1fr);
    gap: 2px;
    min-height: 0;
  }
  .head {
    text-align: center;
    font-size: 12px;
  }
  .cell {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    gap: 1px;
    padding: 2px 4px;
    border-radius: 6px;
    background: var(--panel-2);
    overflow: hidden;
    min-height: 0;
    text-align: left;
  }
  .cell.other {
    opacity: 0.45;
  }
  .cell.today .num {
    color: var(--accent);
  }
  .num {
    font-size: 13px;
    font-weight: 500;
  }
  .pill {
    font-size: 12px;
    padding: 0 4px;
    border-radius: 4px;
    display: block;
    min-height: 0;
    background: var(--accent-bg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: left;
  }
  .pill.task {
    background: transparent;
    color: var(--soft);
  }
  .pill.done {
    text-decoration: line-through;
    opacity: 0.6;
  }
  .more {
    font-size: 12px;
  }
  .week {
    display: grid;
    grid-template-columns: 48px repeat(var(--cols), 1fr);
    gap: 2px;
  }
  .dayhead {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 2px;
    line-height: 1.2;
  }
  .dayhead.today strong {
    color: var(--accent);
  }
  .small {
    font-size: 12px;
    align-self: center;
  }
  .allday {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }
  .scroller {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .timetable {
    position: relative;
    display: grid;
    grid-template-columns: 48px repeat(var(--cols), 1fr);
    gap: 2px;
  }
  .hours {
    position: relative;
  }
  .hours span {
    position: absolute;
    right: 4px;
    font-size: 12px;
    color: var(--muted);
    transform: translateY(-50%);
  }
  .column {
    position: relative;
    border-radius: 4px;
  }
  .column.today {
    background: color-mix(in srgb, var(--accent) 6%, transparent);
  }
  .line {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
  }
  .event {
    display: block;
    position: absolute;
    left: 2px;
    right: 2px;
    height: 40px;
    padding: 2px 6px;
    font-size: 12px;
    line-height: 1.25;
    text-align: left;
    overflow: hidden;
    border-radius: 6px;
    background: var(--accent-bg);
  }
</style>
