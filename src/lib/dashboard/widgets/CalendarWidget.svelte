<script lang="ts">
  import { app } from "../../app/state.svelte";
  import type { CalendarView } from "../../app/settings";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { isoDate } from "../../vault/daily";
  import Icon from "../../ui/Icon.svelte";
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
      <Icon name="prev" size={14} />
    </button>
    <button class="ghost nav" onclick={() => (anchor = new Date())}>Today</button>
    <button
      class="ghost nav"
      onclick={() => (anchor = shiftAnchor(view, anchor, 1))}
      aria-label="Forward"
    >
      <Icon name="next" size={14} />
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
    gap: 0.4rem;
    font-size: 0.85rem;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    flex-wrap: wrap;
  }
  .nav {
    padding: 0.15rem 0.4rem;
    display: inline-flex;
    align-items: center;
  }
  .title {
    margin: 0 auto 0 0.4rem;
  }
  .switch {
    display: flex;
    background: var(--panel-2);
    border-radius: var(--radius-sm);
    padding: 2px;
  }
  .switch button {
    padding: 0.15rem 0.5rem;
    font-size: 0.78rem;
    color: var(--muted);
  }
  .switch button.on {
    background: var(--accent);
    color: #fff;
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
    font-size: 0.72rem;
  }
  .cell {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 1px;
    padding: 0.15rem 0.25rem;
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
    background: var(--accent);
    color: #fff;
    border-radius: 999px;
    padding: 0 0.35rem;
    align-self: flex-start;
  }
  .num {
    font-size: 0.78rem;
    font-weight: 600;
  }
  .pill {
    font-size: 0.68rem;
    padding: 0 0.3rem;
    border-radius: 4px;
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: left;
  }
  .pill.task {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .pill.done {
    text-decoration: line-through;
    opacity: 0.6;
  }
  .more {
    font-size: 0.68rem;
  }
  .week {
    display: grid;
    grid-template-columns: 3rem repeat(var(--cols), 1fr);
    gap: 2px;
  }
  .dayhead {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.1rem;
    line-height: 1.2;
  }
  .dayhead.today strong {
    color: var(--accent);
  }
  .small {
    font-size: 0.65rem;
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
    grid-template-columns: 3rem repeat(var(--cols), 1fr);
    gap: 2px;
  }
  .hours {
    position: relative;
  }
  .hours span {
    position: absolute;
    right: 0.3rem;
    font-size: 0.68rem;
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
    position: absolute;
    left: 2px;
    right: 2px;
    height: 40px;
    padding: 0.15rem 0.35rem;
    font-size: 0.72rem;
    line-height: 1.25;
    text-align: left;
    overflow: hidden;
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 28%, var(--panel));
    border-left: 3px solid var(--accent);
  }
</style>
