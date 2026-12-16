<script lang="ts">
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { formatDuration } from "../vault/duration";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { planner } from "../planner/plannerStore.svelte";
  import { minutesBetween, planWindow, type Block, type Fixed } from "../planner/schedule";
  import { priorityLabel } from "../planner/items";
  import { readItems } from "../planner/items";
  import { noteIndex } from "../app/noteIndex.svelte";

  /**
   * The week as the planner sees it: your timetable (from Google Calendar) in grey, the
   * getting ready and trips around it striped, and the tasks, hobbies and projects it fitted
   * in. What didn't fit is listed on the right.
   */
  const FIRST_HOUR = 7;
  const LAST_HOUR = 24;
  const PX = 0.75; // pixels per minute

  let week = $state(0);
  let open = $state<{ block?: Block; fixed?: Fixed; x: number; y: number } | null>(null);
  let now = $state(new Date());
  $effect(() => {
    const timer = setInterval(() => (now = new Date()), 60_000);
    return () => clearInterval(timer);
  });

  const monday = $derived.by(() => {
    const { from } = planWindow(now);
    return new Date(from.getFullYear(), from.getMonth(), from.getDate() + week * 7);
  });
  const days = $derived(
    Array.from(
      { length: 7 },
      (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i),
    ),
  );

  type Shown = {
    key: string;
    start: Date;
    end: Date;
    title: string;
    kind: string;
    block?: Block;
    fixed?: Fixed;
  };

  const shown = $derived.by(() => {
    const list: Shown[] = [];
    for (const f of planner.fixed) {
      if (f.allDay) continue;
      list.push({
        key: `f:${f.id}`,
        start: new Date(f.start),
        end: new Date(f.end),
        title: f.title,
        kind: "fixed",
        fixed: f,
      });
    }
    for (const b of planner.plan?.blocks ?? []) {
      list.push({
        key: b.id,
        start: new Date(b.start),
        end: new Date(b.end),
        title: b.title,
        kind: b.kind,
        block: b,
      });
    }
    return list;
  });

  /** Each day's items, side by side where they overlap. */
  const columns = $derived(
    days.map((day) => {
      const start = day.getTime();
      const end = start + 86_400_000;
      const items = shown
        .filter((s) => s.end.getTime() > start && s.start.getTime() < end)
        .sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());
      const lanes: number[] = [];
      const placed = items.map((item) => {
        let lane = lanes.findIndex((free) => free <= item.start.getTime());
        if (lane === -1) lane = lanes.push(0) - 1;
        lanes[lane] = item.end.getTime();
        return { item, lane };
      });
      return placed.map(({ item, lane }) => {
        const overlapping = placed.filter(
          (p) => p.item.start < item.end && item.start < p.item.end,
        );
        const width = Math.max(...overlapping.map((p) => p.lane)) + 1;
        const from = Math.max(item.start.getTime(), start);
        const top = ((from - start) / 60_000 - FIRST_HOUR * 60) * PX;
        const height = Math.max(14, ((Math.min(item.end.getTime(), end) - from) / 60_000) * PX);
        return { item, lane, width, top: Math.max(0, top), height };
      });
    }),
  );

  const nowTop = $derived((now.getHours() * 60 + now.getMinutes() - FIRST_HOUR * 60) * PX);
  const isToday = (day: Date) => day.toDateString() === now.toDateString();

  /** How much time each hobby and project gets this week, against what it asks for. */
  const progress = $derived.by(() => {
    const items = readItems(noteIndex.notes, app.settings.planner.taskMinutes).filter(
      (i) => i.kind !== "task",
    );
    const start = monday.getTime();
    const end = start + 7 * 86_400_000;
    return items.map((item) => {
      const minutes = (planner.plan?.blocks ?? [])
        .filter((b) => b.item === item.id && b.kind === item.kind)
        .filter((b) => Date.parse(b.start) >= start && Date.parse(b.start) < end)
        .reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0);
      return { item, minutes };
    });
  });

  const range = $derived(
    `${days[0].toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString(undefined, { day: "numeric", month: "short" })}`,
  );

  function time(date: Date): string {
    return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }

  function show(event: MouseEvent, entry: Shown) {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    open = { block: entry.block, fixed: entry.fixed, x: rect.right + 8, y: rect.top };
  }

  function icon(entry: Shown): string {
    if (entry.kind === "trip") {
      return (
        { bus: "bus", train: "train-front", car: "car", bike: "bike", walk: "footprints" }[
          entry.block?.mode ?? "bus"
        ] ?? "route"
      );
    }
    return (
      {
        ready: "clock",
        task: "list-todo",
        hobby: "sparkles",
        project: "folder-kanban",
        fixed: "calendar-clock",
      }[entry.kind] ?? "clock"
    );
  }

  const status = $derived.by(() => {
    const g = planner.google;
    if (!g?.connected) return "Google Calendar isn't connected";
    if (!g.writes) return "Planning around Google Calendar; another computer writes the plan";
    if (planner.pushed) {
      const minutes = Math.round((now.getTime() - Date.parse(planner.pushed.at)) / 60_000);
      return `In your LifeHQ calendar · updated ${minutes < 1 ? "just now" : `${minutes} min ago`}`;
    }
    return "In your LifeHQ calendar";
  });
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === "Escape" && open) open = null;
  }}
/>

<div class="planner">
  <header>
    <div class="title">
      <h1>{week === 0 ? "This week" : "Next week"}</h1>
      <span class="muted">{range}</span>
    </div>
    <div class="nav">
      <button class="icon" title="This week" disabled={week === 0} onclick={() => (week = 0)}>
        <LucideIcon name="arrow-up" size={14} />
      </button>
      <button class="icon" title="Next week" disabled={week === 1} onclick={() => (week = 1)}>
        <LucideIcon name="arrow-down" size={14} />
      </button>
    </div>
    <span class="spacer"></span>
    <span
      class="status"
      class:warn={!planner.google?.connected || planner.error}
      title={planner.error}
    >
      <LucideIcon
        name={planner.google?.connected ? "calendar-clock" : "triangle-alert"}
        size={14}
      />
      {planner.error ? planner.error : status}
    </span>
    {#if !planner.google?.connected}
      <button onclick={() => ui.openSettings("planner")}>Connect</button>
    {/if}
    <button onclick={() => app.go("hobbies")}>
      <LucideIcon name="sparkles" size={14} /> Hobbies
    </button>
    <button class="primary" disabled={planner.busy} onclick={() => planner.run()}>
      <LucideIcon name="refresh-cw" size={14} /> Plan again
    </button>
  </header>

  <div class="body">
    <div class="grid" style:--px={PX}>
      <div class="days">
        <span></span>
        {#each days as day (day.toISOString())}
          <span class="day" class:today={isToday(day)}>
            {day.toLocaleDateString(undefined, { weekday: "short" })}
            <b>{day.getDate()}</b>
          </span>
        {/each}
      </div>
      <div class="scroll">
        <div class="canvas" style:height="{(LAST_HOUR - FIRST_HOUR) * 60 * PX}px">
          <div class="hours">
            {#each Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i) as hour (hour)}
              <span style:top="{(hour - FIRST_HOUR) * 60 * PX}px">
                {String(hour).padStart(2, "0")}:00
              </span>
            {/each}
          </div>
          {#each columns as column, i (days[i].toISOString())}
            <div class="column" class:today={isToday(days[i])}>
              {#each column as { item, lane, width, top, height } (item.key)}
                <button
                  class="entry {item.kind}"
                  class:squeezed={item.block?.squeezed}
                  class:past={item.end < now}
                  style:top="{top}px"
                  style:height="{height}px"
                  style:left="calc({(lane / width) * 100}% + 2px)"
                  style:width="calc({100 / width}% - 4px)"
                  title="{item.title} · {time(item.start)}–{time(item.end)}"
                  onclick={(e) => show(e, item)}
                >
                  <span class="line">
                    <LucideIcon name={icon(item)} size={11} />
                    <span class="name">{item.title}</span>
                  </span>
                  {#if height > 30}<span class="when">
                      {time(item.start)}–{time(item.end)}
                    </span>{/if}
                </button>
              {/each}
              {#if isToday(days[i]) && nowTop > 0}
                <div class="now" style:top="{nowTop}px"></div>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    </div>

    <aside class="side">
      <section>
        <h2>Didn't fit</h2>
        {#if planner.plan?.unplaced.length}
          <ul>
            {#each planner.plan.unplaced as miss (miss.item)}
              <li>
                <button class="link" onclick={() => app.open(miss.path, miss.line)}>
                  {miss.title}
                </button>
                <span class="muted">{formatDuration(miss.minutes)} · {miss.why}</span>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="muted">Everything fits this week.</p>
        {/if}
      </section>
      <section>
        <h2>Time this week</h2>
        {#if progress.length}
          <ul>
            {#each progress as { item, minutes } (item.id)}
              <li class="bar">
                <span class="row">
                  <button class="link" onclick={() => app.open(item.path, item.line)}>
                    {item.title}
                  </button>
                  <span class="muted">
                    {formatDuration(minutes)} / {formatDuration(item.minutes)}
                  </span>
                </span>
                <span class="track">
                  <span style:width="{Math.min(100, (minutes / item.minutes) * 100)}%"></span>
                </span>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="muted">
            Add hobbies, or a project with <code>weekly: 3h</code>, to give them time each week.
          </p>
        {/if}
      </section>
      <section class="legend">
        <span><i class="fixed"></i> Your timetable</span>
        <span><i class="trip"></i> Getting ready and trips</span>
        <span><i class="task"></i> Tasks</span>
        <span><i class="hobby"></i> Hobbies</span>
        <span><i class="project"></i> Projects</span>
      </section>
    </aside>
  </div>
</div>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={() => (open = null)}></div>
  <div
    class="popover"
    style:left="{Math.min(open.x, window.innerWidth - 300)}px"
    style:top="{Math.min(open.y, window.innerHeight - 220)}px"
  >
    {#if open.block}
      {@const b = open.block}
      <h3>{b.title}</h3>
      <p class="muted">
        {new Date(b.start).toLocaleDateString(undefined, {
          weekday: "long",
          day: "numeric",
          month: "long",
        })},
        {time(new Date(b.start))}–{time(new Date(b.end))}
      </p>
      {#if b.note}<p>{b.note}</p>{/if}
      {#if b.squeezed}<p class="warn">Squeezed in: there was no room in your usual day.</p>{/if}
      {#if b.item}
        {@const item = readItems(noteIndex.notes, app.settings.planner.taskMinutes).find(
          (i) => i.id === b.item,
        )}
        {#if item}<p class="muted">
            {priorityLabel(item.priority)} priority{item.skippable ? " · skippable" : ""}
          </p>{/if}
      {/if}
      {#if b.path}
        <button class="primary" onclick={() => (app.open(b.path!, b.line), (open = null))}>
          <LucideIcon name="external-link" size={14} /> Open note
        </button>
      {/if}
    {:else if open.fixed}
      {@const f = open.fixed}
      <h3>{f.title}</h3>
      <p class="muted">
        {time(new Date(f.start))}–{time(new Date(f.end))} · {f.calendarName ?? "Google Calendar"}
      </p>
      {#if f.location}<p>{f.location}</p>{/if}
    {/if}
  </div>
{/if}

<style>
  .planner {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    padding: 1rem 1.25rem 0.75rem;
    gap: 0.75rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  .title {
    display: flex;
    align-items: baseline;
    gap: 0.6rem;
  }
  h1 {
    margin: 0;
    font-size: 1.4rem;
  }
  .nav {
    display: flex;
    gap: 0.2rem;
  }
  header button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .icon {
    padding: 0.3rem 0.45rem;
  }
  .spacer {
    flex: 1;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    max-width: 28rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .status.warn {
    color: var(--danger);
  }
  .muted {
    color: var(--muted);
  }
  .body {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr 16rem;
    gap: 1rem;
  }
  .grid {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
    overflow: hidden;
  }
  .days,
  .canvas {
    display: grid;
    grid-template-columns: 3.2rem repeat(7, 1fr);
  }
  .days {
    border-bottom: 1px solid var(--line);
  }
  .day {
    padding: 0.45rem 0.5rem;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .day b {
    margin-left: 0.25rem;
    color: var(--text);
  }
  .day.today b {
    color: var(--accent);
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .canvas {
    position: relative;
  }
  .hours {
    position: relative;
  }
  .hours span {
    position: absolute;
    right: 0.4rem;
    transform: translateY(-0.45rem);
    font-size: 0.7rem;
    color: var(--muted);
  }
  .column {
    position: relative;
    border-left: 1px solid var(--line);
    background-image: linear-gradient(var(--line) 1px, transparent 1px);
    background-size: 100% calc(60px * var(--px));
  }
  .column.today {
    background-color: color-mix(in srgb, var(--accent) 4%, transparent);
  }
  .entry {
    position: absolute;
    display: flex;
    flex-direction: column;
    gap: 0.05rem;
    padding: 0.15rem 0.35rem;
    overflow: hidden;
    border: 0;
    border-left: 3px solid var(--muted);
    border-radius: 6px;
    text-align: left;
    font-size: 0.72rem;
    line-height: 1.25;
    color: var(--text);
    background: var(--panel-2);
    --hue: var(--accent);
  }
  .entry .line {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    min-width: 0;
  }
  .entry .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
  .entry .when {
    color: var(--muted);
    font-size: 0.68rem;
  }
  .entry.task,
  .entry.hobby,
  .entry.project {
    border-left-color: var(--hue);
    background: color-mix(in srgb, var(--hue) 22%, var(--panel));
  }
  .entry.hobby,
  i.hobby {
    --hue: oklch(var(--folder-l) var(--folder-c) 160);
  }
  .entry.project,
  i.project {
    --hue: oklch(var(--folder-l) var(--folder-c) 80);
  }
  .entry.trip,
  .entry.ready {
    border-left-color: var(--line);
    background: repeating-linear-gradient(
      -45deg,
      var(--panel-2) 0 6px,
      color-mix(in srgb, var(--panel-2) 60%, var(--panel)) 6px 12px
    );
    color: var(--muted);
  }
  .entry.squeezed {
    outline: 1px dashed var(--danger);
  }
  .entry.past {
    opacity: 0.55;
  }
  .now {
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--danger);
    z-index: 2;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
    overflow: auto;
  }
  h2 {
    margin: 0 0 0.4rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  li {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    font-size: 0.88rem;
  }
  li .muted {
    font-size: 0.8rem;
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    text-align: left;
    font-weight: 500;
  }
  .link:hover {
    color: var(--accent);
  }
  .bar .row {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .track {
    height: 0.35rem;
    border-radius: 999px;
    background: var(--panel-2);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .legend {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .legend i {
    display: inline-block;
    width: 0.7rem;
    height: 0.7rem;
    margin-right: 0.4rem;
    border-radius: 3px;
    vertical-align: -1px;
    background: var(--panel-2);
  }
  .legend i.task {
    background: var(--accent);
  }
  .legend i.hobby,
  .legend i.project {
    background: var(--hue);
  }
  .legend i.trip {
    background: repeating-linear-gradient(-45deg, var(--panel-2) 0 3px, var(--line) 3px 6px);
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 20;
  }
  .popover {
    position: fixed;
    z-index: 21;
    width: 18rem;
    padding: 0.85rem 0.95rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--panel);
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .popover h3 {
    margin: 0;
    font-size: 1rem;
  }
  .popover p {
    margin: 0;
    font-size: 0.86rem;
  }
  .popover .warn {
    color: var(--danger);
  }
  .popover button {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin-top: 0.3rem;
  }
  @container (max-width: 50rem) {
    .body {
      grid-template-columns: 1fr;
    }
  }
</style>
