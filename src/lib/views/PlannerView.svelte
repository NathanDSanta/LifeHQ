<script module lang="ts">
  /** Where the calendar was left, so coming back to it finds the same page. */
  const place = $state({ view: "week" as "week" | "month" | "year", anchor: new Date() });
</script>

<script lang="ts">
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { ui } from "../app/ui.svelte";
  import { addDays, shiftAnchor, viewDays, viewTitle } from "../dashboard/calendar";
  import MonthPicker from "../notes/MonthPicker.svelte";
  import { itemsByDay } from "../planner/days";
  import { hash, priorityLabel, readItems, taskMeta, taskTitle, type Item } from "../planner/items";
  import { planner } from "../planner/plannerStore.svelte";
  import { minutesBetween, planWindow, type Block, type Fixed } from "../planner/schedule";
  import { deleteTask, editTask, taskMenu } from "../planner/taskMenu";
  import { studyTimer } from "../timer/timer.svelte";
  import { dialog } from "../ui/dialog.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu, type MenuEntry } from "../ui/menu.svelte";
  import { ease, rise } from "../ui/motion";
  import { notify } from "../ui/notify.svelte";
  import Popover from "../ui/Popover.svelte";
  import { clockTime, isoDate } from "../vault/daily";
  import { formatDuration, parseDuration } from "../vault/duration";
  import { diaryDay, findTasks, type Task } from "../vault/tasks";
  import MonthView from "./calendar/MonthView.svelte";
  import YearView from "./calendar/YearView.svelte";

  /**
   * The calendar. The week: your calendar in grey, the trips around it dotted, and the tasks, hobbies and
   * projects the planner fitted in, in colour. Drag one to put it somewhere yourself; the
   * rest is planned around it. The planner plans this week and the next; every other week,
   * month and year shows your calendar and the tasks with a date.
   */
  const FIRST_HOUR = 7;
  const LAST_HOUR = 24;
  const PX = 0.8; // pixels per minute
  const GUTTER = 56;
  const STEP = 15;

  let now = $state(new Date());
  let canvas = $state<HTMLElement>();
  let tray = $state(false);
  let details = $state<{ entry: Entry; anchor: Element } | null>(null);
  let times = $state<Element | null>(null);
  let picking = $state<Element | null>(null);

  $effect(() => {
    const timer = setInterval(() => (now = new Date()), 60_000);
    return () => clearInterval(timer);
  });

  const VIEWS = ["week", "month", "year"] as const;
  const view = $derived(place.view);
  const monday = $derived(viewDays("week", place.anchor)[0]);
  /** The first day shown, and the one after the last. */
  const range = $derived.by((): [Date, Date] => {
    const year = place.anchor.getFullYear();
    if (view === "year") return [new Date(year, 0, 1), new Date(year + 1, 0, 1)];
    const shown = viewDays(view, place.anchor);
    return [shown[0], addDays(shown.at(-1)!, 1)];
  });
  const here = $derived(now >= range[0] && now < range[1]);
  /** Weeks from this one: 0 is this week. */
  const away = $derived(Math.round((monday.getTime() - planWindow(now).from.getTime()) / 6048e5));
  const planned = $derived(view === "week" && (away === 0 || away === 1));

  $effect(() => {
    void planner.google;
    void planner.look(...range);
  });

  const events = $derived(planner.eventsSeen);
  const items = $derived(
    itemsByDay({ events, blocks: planner.plan?.blocks ?? [], notes: noteIndex.notes }, ...range),
  );
  const written = $derived(new Set(noteIndex.notes.flatMap((n) => diaryDay(n.path) ?? [])));

  const title = $derived.by(() => {
    if (view === "year") return String(place.anchor.getFullYear());
    if (view === "month") return viewTitle("month", place.anchor);
    const near = ({ "-1": "Last week", 0: "This week", 1: "Next week" } as const)[away as 0];
    const year = monday.getFullYear() === now.getFullYear() ? "" : ` ${monday.getFullYear()}`;
    return near ?? viewTitle("week", monday) + year;
  });
  const summary = $derived.by(() => {
    const month = isoDate(place.anchor).slice(0, 7);
    const all = [...items].flatMap(([day, list]) =>
      view !== "month" || day.startsWith(month) ? list : [],
    );
    const tasks = all.filter((i) => i.kind === "task").length;
    const count = (n: number, one: string) => n && `${n} ${n === 1 ? one : `${one}s`}`;
    return (
      [count(all.length - tasks, "event"), count(tasks, "task")].filter(Boolean).join(", ") ||
      "Nothing yet"
    );
  });

  function move(step: number) {
    const year = place.anchor.getFullYear() + step;
    place.anchor =
      view === "year"
        ? new Date(year, place.anchor.getMonth(), 1)
        : shiftAnchor(view, place.anchor, step);
  }

  function goTo(day: Date, next = view) {
    place.anchor = day;
    place.view = next;
  }

  const days = $derived(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));

  interface Entry {
    key: string;
    title: string;
    kind: string;
    start: Date;
    end: Date;
    day: number;
    lane: number;
    lanes: number;
    top: number;
    height: number;
    block?: Block;
    fixed?: Fixed;
  }

  /** Everything in the week with its place on the page, side by side where it overlaps. */
  const entries = $derived.by(() => {
    const all = [
      ...events
        .filter((f) => !f.allDay)
        .map((f) => ({ ...f, key: `f:${f.id}`, kind: "fixed", fixed: f })),
      ...(planner.plan?.blocks ?? []).map((b) => ({ ...b, key: b.id, block: b })),
    ];
    return days.flatMap((day, index) => {
      const from = day.getTime();
      const to = addDays(day, 1).getTime();
      const placed: Entry[] = [];
      const free: number[] = [];
      for (const item of all
        .filter((x) => Date.parse(x.end) > from && Date.parse(x.start) < to)
        .sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))) {
        const start = new Date(item.start);
        const end = new Date(item.end);
        let lane = free.findIndex((at) => at <= start.getTime());
        if (lane === -1) lane = free.push(0) - 1;
        free[lane] = end.getTime();
        const top = Math.max(0, ((start.getTime() - from) / 60_000 - FIRST_HOUR * 60) * PX);
        const bottom = ((Math.min(end.getTime(), to) - from) / 60_000 - FIRST_HOUR * 60) * PX;
        placed.push({
          key: `${item.key}:${index}`,
          title: item.title,
          kind: item.kind,
          start,
          end,
          day: index,
          lane,
          lanes: 1,
          top,
          // A short trip is only a dot or two of line: its name would run into what follows.
          height: Math.max(isTrip(item.kind) ? 4 : 20, bottom - top),
          block: "block" in item ? item.block : undefined,
          fixed: "fixed" in item ? item.fixed : undefined,
        });
      }
      for (const e of placed)
        e.lanes =
          Math.max(...placed.filter((p) => p.start < e.end && e.start < p.end).map((p) => p.lane)) +
          1;
      return placed;
    });
  });

  const wants = $derived(readItems(noteIndex.notes, app.settings.planner.taskMinutes));
  /** How much time each hobby and project gets this week, against what it asks for. */
  const progress = $derived(
    wants
      .filter((i) => i.kind !== "task")
      .map((item) => ({
        item,
        skipped: planner.choices.skips.some(
          (k) => k.item === item.id && k.week === isoDate(monday),
        ),
        timed: studyTimer.minutes(
          (s) =>
            (s.item === item.id || (item.kind === "project" && s.project === item.path)) &&
            new Date(s.start) >= monday &&
            new Date(s.start) < addDays(monday, 7),
        ),
        minutes: (planner.plan?.blocks ?? [])
          .filter((b) => b.item === item.id && b.kind === item.kind)
          .filter((b) => {
            const at = new Date(b.start);
            return at >= monday && at < addDays(monday, 7);
          })
          .reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0),
      })),
  );
  const misses = $derived(planner.plan?.unplaced ?? []);

  /** Tasks without a day: the planner leaves them alone until you drag one onto the week. */
  const loose = $derived(
    noteIndex.notes
      .flatMap(findTasks)
      .filter((t) => !t.done && " /".includes(t.mark) && !t.due && !taskMeta(t.text).on),
  );

  const nowTop = $derived((now.getHours() * 60 + now.getMinutes() - FIRST_HOUR * 60) * PX);
  const isToday = (day: Date) => day.toDateString() === now.toDateString();
  const span = (e: { start: Date; end: Date }) => `${clockTime(e.start)} to ${clockTime(e.end)}`;

  const calendarStatus = $derived.by(() => {
    if (planner.error) return planner.error;
    const g = planner.google;
    if (!g?.connected) return "";
    if (!g.writes) return "Another computer writes the plan to Google Calendar";
    return "Also in your LifeHQ calendar on Google";
  });

  // Dragging -------------------------------------------------------------

  interface Drag {
    title: string;
    kind: string;
    /** Minutes from midnight, and the day of the week it is over. */
    day: number;
    start: number;
    minutes: number;
    /** How far into the block it was picked up. */
    grab: number;
    resize: boolean;
    from: { x: number; y: number };
    moved: boolean;
    entry?: Entry;
    task?: Task;
  }
  let drag = $state<Drag | null>(null);
  const isTrip = (kind: string) => kind === "trip" || kind === "ready";
  const canMove = (e: Entry) => !!e.block?.item && e.kind !== "trip";
  const minuteOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

  function grab(event: PointerEvent, entry: Entry, resize = false) {
    if (event.button !== 0 || !canMove(entry)) return;
    event.stopPropagation();
    const at = pointAt(event);
    const start = minuteOf(entry.start);
    drag = {
      title: entry.title,
      kind: entry.kind,
      day: entry.day,
      start,
      minutes: minutesBetween(entry.block!.start, entry.block!.end),
      grab: at ? at.minute - start : 0,
      resize,
      from: { x: event.clientX, y: event.clientY },
      moved: false,
      entry,
    };
  }

  function grabTask(event: PointerEvent, task: Task) {
    if (event.button !== 0) return;
    const minutes = taskMeta(task.text).minutes ?? app.settings.planner.taskMinutes;
    drag = {
      title: taskTitle(task.text),
      kind: "task",
      day: -1,
      start: 0,
      minutes,
      grab: Math.min(minutes / 2, 30),
      resize: false,
      from: { x: event.clientX, y: event.clientY },
      moved: false,
      task,
    };
  }

  /** The day and minute under the pointer, or null outside the week. */
  function pointAt(event: PointerEvent): { day: number; minute: number } | null {
    const box = canvas?.getBoundingClientRect();
    if (!box) return null;
    const x = event.clientX - box.left - GUTTER;
    const day = Math.floor(x / ((box.width - GUTTER) / 7));
    if (day < 0 || day > 6) return null;
    return { day, minute: (event.clientY - box.top) / PX + FIRST_HOUR * 60 };
  }

  function onMove(event: PointerEvent) {
    if (!drag) return;
    const { x, y } = drag.from;
    if (!drag.moved && Math.hypot(event.clientX - x, event.clientY - y) < 4) return;
    drag.moved = true;
    const at = pointAt(event);
    if (!at) return void (drag.task && (drag.day = -1));
    const snap = (m: number) => Math.round(m / STEP) * STEP;
    if (drag.resize) drag.minutes = Math.max(STEP, snap(at.minute - drag.start));
    else {
      drag.day = at.day;
      drag.start = Math.max(0, Math.min(snap(at.minute - drag.grab), 24 * 60 - drag.minutes));
    }
  }

  async function onUp() {
    const done = drag;
    drag = null;
    if (!done?.moved) {
      if (done?.entry && !done.resize) show(done.entry);
      return;
    }
    if (done.day < 0) return;
    const start = new Date(days[done.day]);
    start.setMinutes(done.start);
    const end = new Date(start.getTime() + done.minutes * 60_000);
    if (done.entry?.block?.item)
      await planner.pin(done.entry.block.item, start, end, done.entry.block);
    if (done.task) {
      const { path, text } = done.task;
      await editTask(done.task, { on: isoDate(start) });
      // Further away there is no plan yet: the day is what it will go by.
      if (planned) await planner.pin(`t-${hash(`${path}\n${taskTitle(text)}`)}`, start, end);
    }
  }

  function show(entry: Entry) {
    const anchor = canvas?.querySelector(`[data-key="${CSS.escape(entry.key)}"]`);
    if (anchor) details = { entry, anchor };
  }

  // Right-click ----------------------------------------------------------

  async function changeLength(block: Block) {
    const answer = await dialog.prompt({
      title: `How long for ${block.title}?`,
      value: formatDuration(minutesBetween(block.start, block.end)),
      confirm: "Set",
    });
    if (!answer?.trim()) return;
    const minutes = parseDuration(answer);
    if (!minutes) return notify.show("Write it like 45m or 2h", "warn");
    const start = new Date(block.start);
    await planner.pin(block.item!, start, new Date(start.getTime() + minutes * 60_000), block);
  }

  function entryMenu(event: MouseEvent, entry: Entry) {
    const block = entry.block;
    if (!block?.item || entry.kind === "trip") {
      return contextMenu.show(event, [
        { label: "What is it?", icon: "clock", run: () => show(entry) },
        ...(entry.fixed
          ? [
              {
                label: "Start a timer",
                icon: "timer",
                run: () =>
                  studyTimer.begin({
                    title: entry.title,
                    goal: minutesBetween(entry.fixed!.start, entry.fixed!.end),
                  }),
              },
              "-" as const,
              { label: "Hide it here", icon: "ban", hint: "Del", run: () => remove(entry) },
            ]
          : []),
      ]);
    }
    const task = entry.kind === "task" && block.path && block.line !== undefined;
    const list: MenuEntry[] = [
      { label: "Open its note", icon: "file-text", run: () => app.open(block.path!, block.line) },
      {
        label: "Start a timer",
        icon: "timer",
        run: () => studyTimer.begin(studyTimer.subjectOf(block)),
      },
      block.pinned
        ? { label: "Let it move", icon: "calendar-clock", run: () => planner.unpin(block) }
        : {
            label: "Keep at this time",
            icon: "pin",
            run: () => planner.pin(block.item!, entry.start, entry.end, block),
          },
      { label: "Change length…", icon: "hourglass", run: () => changeLength(block) },
      ...(task
        ? [
            {
              label: "Task…",
              icon: "square-check",
              run: () => contextMenu.next(taskMenu({ path: block.path!, line: block.line! })),
            },
          ]
        : [
            {
              label: "Skip this week",
              icon: "skip-forward",
              run: () => skip(block.item!, entry.title),
            },
          ]),
      "-",
      {
        label: task ? "Delete the task…" : "Take this one off",
        icon: "trash-2",
        hint: "Del",
        danger: true,
        run: () => remove(entry),
      },
    ];
    contextMenu.show(event, list);
  }

  async function skip(item: string, title: string) {
    await planner.skip(item, monday);
    notify.show(`${title} skipped this week`, "info", 6000, {
      label: "Undo",
      run: () => planner.skip(item, monday, false),
    });
  }

  /** Delete, on what is open or has the keyboard. */
  function onDelete(event: KeyboardEvent) {
    const target = event.target as Element;
    if (event.key !== "Delete" || dialog.current || target.closest("input, textarea")) return;
    const key = target.closest<HTMLElement>("[data-key]")?.dataset.key;
    const entry = details?.entry ?? entries.find((e) => e.key === key);
    if (!entry) return;
    event.preventDefault();
    void remove(entry);
  }

  /** Deleting means what the thing is: a task goes, a hobby's time is given up, an event hides. */
  async function remove(entry: Entry) {
    const { block, fixed, title } = entry;
    details = null;
    if (fixed) {
      await planner.hide(fixed);
      return notify.show(`${title} is hidden here. It's still in Google Calendar`, "info", 6000, {
        label: "Undo",
        run: () => planner.hide(fixed, false),
      });
    }
    if (!block?.item || entry.kind === "trip")
      return notify.show("It goes with what it's for: delete that instead", "warn");
    if (entry.kind !== "task") {
      await planner.remove(block);
      return notify.show(`${title} is off ${dayName(entry.start)}`, "info", 6000, {
        label: "Undo",
        run: () => planner.putBack(block),
      });
    }
    const sure = await dialog.confirm({
      title: `Delete "${title}"?`,
      body: "The task is deleted from its note too.",
      confirm: "Delete",
      danger: true,
    });
    if (sure) await deleteTask({ path: block.path!, line: block.line! });
  }

  const dayName = (day: Date) => day.toLocaleDateString(undefined, { weekday: "long" });

  function itemOf(block: Block | undefined): Item | undefined {
    return wants.find((i) => i.id === block?.item);
  }
</script>

<svelte:window
  onkeydown={onDelete}
  onpointermove={onMove}
  onpointerup={onUp}
  onkeydowncapture={(e) => {
    if (e.key === "Escape" && drag) ((drag = null), e.stopPropagation());
  }}
/>

<div class="week" class:grabbing={drag?.moved}>
  <header class="view-head">
    <div>
      <h1>
        <button class="title" title="Go to a day" onclick={(e) => (picking = e.currentTarget)}>
          {title}
        </button>
      </h1>
      <p>
        {#if !planned}{summary}
        {:else if misses.length}
          <button class="link" onclick={(e) => (times = e.currentTarget)}>
            {misses.length === 1 ? "1 thing doesn't fit" : `${misses.length} things don't fit`}
          </button>
        {:else}Everything fits{/if}
        {#if planned && progress.length}
          <span>·</span>
          <button class="link quiet" onclick={(e) => (times = e.currentTarget)}>
            Time for each thing
          </button>
        {/if}
        {#if !planner.google?.connected}
          <span>·</span>
          <button class="link" onclick={() => ui.openSettings("planner")}>
            Connect Google Calendar
          </button>
        {/if}
      </p>
    </div>
    {#if view === "week" && away >= 0 && loose.length}
      <button class="ghost" aria-pressed={tray} onclick={() => (tray = !tray)}>
        {loose.length}
        {loose.length === 1 ? "task" : "tasks"} without a day
      </button>
    {/if}
    <button
      class="ghost icon"
      class:busy={planner.busy}
      title={["Plan again", calendarStatus].filter(Boolean).join(". ")}
      aria-label="Plan again"
      disabled={planner.busy}
      onclick={() => planner.run()}
    >
      <LucideIcon name="refresh-cw" />
    </button>
    {#if !here}<button class="ghost" onclick={() => goTo(new Date())}>Today</button>{/if}
    <div class="views" role="radiogroup" aria-label="How much to show">
      {#each VIEWS as v (v)}
        <button
          class="ghost"
          role="radio"
          aria-checked={view === v}
          onclick={() => (place.view = v)}
        >
          {v[0].toUpperCase() + v.slice(1)}
        </button>
      {/each}
    </div>
    <button class="ghost icon" aria-label="Previous {view}" onclick={() => move(-1)}>
      <LucideIcon name="chevron-left" />
    </button>
    <button class="ghost icon" aria-label="Next {view}" onclick={() => move(1)}>
      <LucideIcon name="chevron-right" />
    </button>
  </header>

  {#if view === "month"}
    <MonthView anchor={place.anchor} {items} {written} {now} onweek={(day) => goTo(day, "week")} />
  {:else if view === "year"}
    <YearView
      year={place.anchor.getFullYear()}
      {items}
      {written}
      {now}
      onmonth={(month) => goTo(month, "month")}
      onweek={(day) => goTo(day, "week")}
    />
  {:else}
    <div class="body">
      <div class="scroll">
        <div class="days" style:--gutter="{GUTTER}px">
          {#each days as day (day.getTime())}
            <button class="ghost" class:today={isToday(day)} onclick={() => app.openDay(day)}>
              {day.toLocaleDateString(undefined, { weekday: "short", day: "numeric" })}
              {#if written.has(isoDate(day))}<i class="wrote" title="You wrote this day"></i>{/if}
            </button>
          {/each}
          {#each days as day (day.getTime())}
            <div class="allday">
              {#each (items.get(isoDate(day)) ?? []).filter((i) => !i.time) as item (item.key)}
                <button
                  class="ghost {item.kind}"
                  class:done={item.done}
                  title={item.title}
                  onclick={() => item.path && app.open(item.path, item.line)}
                >
                  {item.title}
                </button>
              {/each}
            </div>
          {/each}
        </div>
        <div
          class="canvas"
          bind:this={canvas}
          style:--gutter="{GUTTER}px"
          style:height="{(LAST_HOUR - FIRST_HOUR) * 60 * PX}px"
        >
          {#each { length: LAST_HOUR - FIRST_HOUR - 1 } as _, i (i)}
            <span class="hour" style:top="{(i + 1) * 60 * PX}px">
              {String(FIRST_HOUR + i + 1).padStart(2, "0")}:00
            </span>
          {/each}
          {#each { length: 7 } as _, i (i)}
            <i class="rule" style:--day={i}></i>
          {/each}
          {#each entries as entry (entry.key)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
              class="entry {entry.kind}"
              class:past={entry.end < now}
              class:lifted={drag?.moved && drag.entry?.key === entry.key}
              class:short={entry.height < 32}
              class:movable={canMove(entry)}
              data-key={entry.key}
              style:--day={entry.day}
              style:--lane={entry.lane / entry.lanes}
              style:--share={1 / entry.lanes}
              style:top="{entry.top}px"
              style:height="{entry.height - 2}px"
              title="{entry.title}, {span(entry)}"
              animate:flip={{ duration: 320, easing: ease }}
              in:fade={{ duration: 200 }}
              onpointerdown={(e) => grab(e, entry)}
              oncontextmenu={(e) => entryMenu(e, entry)}
            >
              <button
                class="face"
                onclick={(e) => (e.detail === 0 || !canMove(entry)) && show(entry)}
              >
                {#if entry.height > 14}<span class="name">{entry.title}</span>{/if}
                {#if entry.height >= 44 && !isTrip(entry.kind)}<span class="time">
                    {span(entry)}
                  </span>{/if}
              </button>
              {#if entry.block?.pinned && entry.kind !== "trip"}
                <span class="pin" title="Kept at this time">
                  <LucideIcon name="pin" size={12} />
                </span>
              {/if}
              {#if canMove(entry)}
                <span class="edge" onpointerdown={(e) => grab(e, entry, true)}></span>
              {/if}
            </div>
          {/each}
          {#if drag?.moved && drag.day >= 0}
            <div
              class="entry ghosted {drag.kind}"
              style:--day={drag.day}
              style:--lane={0}
              style:--share={1}
              style:top="{(drag.start - FIRST_HOUR * 60) * PX}px"
              style:height="{drag.minutes * PX - 2}px"
            >
              <span class="face">
                <span class="name">{drag.title}</span>
                <span class="time">
                  {String(Math.floor(drag.start / 60)).padStart(2, "0")}:{String(
                    drag.start % 60,
                  ).padStart(2, "0")} · {formatDuration(drag.minutes)}
                </span>
              </span>
            </div>
          {/if}
          {#each days as day, i (day.getTime())}
            {#if isToday(day) && nowTop > 0}
              <i class="now" style:--day={i} style:top="{nowTop}px"></i>
            {/if}
          {/each}
        </div>
      </div>
      {#if tray && away >= 0 && loose.length}
        <aside transition:rise>
          <p class="muted small">Drag one onto the week</p>
          {#each loose as task (`${task.path}:${task.line}`)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
              class="loose"
              onpointerdown={(e) => grabTask(e, task)}
              oncontextmenu={(e) => contextMenu.show(e, taskMenu(task))}
            >
              {taskTitle(task.text)}
            </div>
          {/each}
        </aside>
      {/if}
    </div>
  {/if}
</div>

{#if picking}
  <Popover anchor={picking} width={280} label="Go to a day" onclose={() => (picking = null)}>
    <MonthPicker date={place.anchor} onpick={(day) => ((picking = null), goTo(day, "week"))} />
  </Popover>
{/if}

{#if details}
  {@const { entry, anchor } = details}
  {@const item = itemOf(entry.block)}
  <Popover {anchor} side="right" width={280} label={entry.title} onclose={() => (details = null)}>
    <h2>{entry.title}</h2>
    <p class="muted">
      {entry.start.toLocaleDateString(undefined, { weekday: "long" })}, {span(entry)}
    </p>
    {#if entry.fixed}
      <p class="muted">
        {[entry.fixed.calendarName, entry.fixed.location].filter(Boolean).join(" · ")}
      </p>
    {/if}
    {#if entry.block?.note}<p>{entry.block.note}</p>{/if}
    {#if entry.block?.squeezed}
      <p class="muted">Squeezed in: there was no room in your usual day.</p>
    {/if}
    {#if item && entry.kind !== "trip"}
      <p class="muted">
        {priorityLabel(item.priority)} priority{item.skippable ? ", skippable" : ""}
      </p>
    {/if}
    {#if entry.fixed || (item && entry.kind !== "trip")}
      <div class="actions">
        {#if item}
          {@const block = entry.block!}
          <button onclick={() => ((details = null), app.open(block.path!, block.line))}>
            Open its note
          </button>
          <button
            class="ghost icon"
            title="Start a timer"
            aria-label="Start a timer"
            onclick={() => ((details = null), void studyTimer.begin(studyTimer.subjectOf(block)))}
          >
            <LucideIcon name="timer" />
          </button>
        {/if}
        <button
          class="ghost icon"
          title="{entry.fixed ? 'Hide it here' : 'Delete'} (Del)"
          aria-label={entry.fixed ? "Hide it here" : "Delete"}
          onclick={() => remove(entry)}
        >
          <LucideIcon name="trash-2" />
        </button>
      </div>
    {/if}
  </Popover>
{/if}

{#if times}
  <Popover anchor={times} width={340} label="Time this week" onclose={() => (times = null)}>
    {#if misses.length}
      <h3>Doesn't fit</h3>
      <ul>
        {#each misses as miss (miss.item)}
          <li>
            <button class="link" onclick={() => ((times = null), app.open(miss.path, miss.line))}>
              {miss.title}
            </button>
            <span class="muted">{formatDuration(miss.minutes)}</span>
            <p class="muted small">{miss.why}</p>
          </li>
        {/each}
      </ul>
    {/if}
    {#if progress.length}
      <h3>Time this week</h3>
      <ul>
        {#each progress as { item, minutes, timed, skipped } (item.id)}
          <li>
            <button class="link" onclick={() => ((times = null), app.open(item.path, item.line))}>
              {item.title}
            </button>
            {#if skipped}
              <button class="link" onclick={() => planner.skip(item.id, monday, false)}>
                Skipped, put it back
              </button>
            {:else}
              <span class="muted">
                {timed ? `${formatDuration(timed)} timed, ` : ""}{formatDuration(minutes)} of {formatDuration(
                  item.minutes,
                )}
              </span>
              <span class="track">
                <span style:transform="scaleX({Math.min(1, minutes / item.minutes)})"></span>
              </span>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    <button class="ghost all" onclick={() => ((times = null), app.go("hobbies"))}>
      <LucideIcon name="sprout" /> Hobbies
    </button>
  </Popover>
{/if}

<style>
  .week {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 24px 32px 0;
  }
  .grabbing,
  .grabbing :global(*) {
    cursor: grabbing !important;
    user-select: none;
  }
  .view-head {
    flex: none;
    margin-bottom: 16px;
  }
  .view-head p {
    display: flex;
    flex-wrap: wrap;
    gap: 0 6px;
  }
  .title {
    height: auto;
    min-height: 0;
    margin: 0 -8px;
    padding: 0 8px;
    background: none;
    font: inherit;
    letter-spacing: inherit;
  }
  .views {
    display: flex;
    gap: 4px;
  }
  .views button {
    padding: 0 12px;
    color: var(--muted);
  }
  .views [aria-checked="true"] {
    background: var(--panel-2);
    color: var(--text);
  }
  .quiet {
    color: var(--muted);
  }
  .busy :global(svg) {
    animation: turn 900ms linear infinite;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 24px;
  }
  .scroll {
    flex: 1;
    min-width: 0;
    overflow: auto;
    scrollbar-gutter: stable;
  }
  .days {
    position: sticky;
    top: 0;
    z-index: 4;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    padding-left: var(--gutter);
    background: var(--bg);
  }
  .days button {
    justify-content: flex-start;
    padding: 0 10px;
  }
  .days .today {
    color: var(--accent);
    font-weight: 500;
  }
  .wrote {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--muted);
  }
  .allday {
    min-width: 0;
    padding: 0 4px;
  }
  .allday button {
    display: block;
    width: 100%;
    height: 22px;
    min-height: 0;
    margin-bottom: 2px;
    padding: 0 6px;
    border-radius: 6px;
    font-size: 12px;
    line-height: 22px;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .allday .task {
    color: var(--accent);
  }
  .allday .done {
    text-decoration: line-through;
    opacity: 0.6;
  }
  .canvas {
    position: relative;
    margin-bottom: 24px;
  }
  .hour {
    position: absolute;
    left: 0;
    transform: translateY(-50%);
    font-size: 12px;
    color: var(--muted);
  }
  .rule {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(var(--gutter) + (100% - var(--gutter)) * var(--day) / 7);
    border-left: 1px solid var(--line);
  }
  .entry {
    --col: calc((100% - var(--gutter)) / 7);
    --hue: var(--accent);
    position: absolute;
    left: calc(var(--gutter) + var(--col) * (var(--day) + var(--lane)) + 4px);
    width: calc(var(--col) * var(--share) - 8px);
    border-radius: 8px;
    overflow: hidden;
    transition:
      background-color var(--quick),
      opacity var(--quick),
      box-shadow var(--quick);
  }
  .face {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 0;
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: 6px 10px;
    border-radius: inherit;
    background: none;
    text-align: left;
    cursor: inherit;
    font-size: 13px;
    line-height: 16px;
  }
  .face:hover:not(:disabled) {
    background: none;
  }
  .face:active:not(:disabled) {
    transform: none;
  }
  .short .face {
    padding: 1px 10px;
  }
  .name {
    flex: none;
    width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .time {
    color: var(--muted);
    font-size: 12px;
    white-space: nowrap;
  }
  .fixed {
    background: var(--panel-2);
  }
  .task,
  .hobby,
  .project {
    background: color-mix(in srgb, var(--hue) 16%, var(--bg));
  }
  .task .name,
  .hobby .name,
  .project .name {
    color: var(--hue);
  }
  .hobby {
    --hue: var(--hobby);
  }
  .project {
    --hue: var(--project);
  }
  .movable {
    cursor: grab;
    touch-action: none;
  }
  .movable:hover {
    background: color-mix(in srgb, var(--hue) 24%, var(--bg));
  }
  /* Getting ready and travelling: a dotted line, not a thing to do. */
  .trip,
  .ready {
    border-radius: 0;
    border-left: 2px dotted var(--muted);
    margin-left: 4px;
  }
  .trip .name,
  .ready .name {
    color: var(--muted);
    font-size: 12px;
  }
  .past {
    opacity: 0.5;
  }
  .lifted {
    opacity: 0.25;
  }
  .ghosted {
    z-index: 3;
    box-shadow: var(--lift);
    transform: scale(1.02);
    pointer-events: none;
  }
  .pin {
    position: absolute;
    top: 7px;
    right: 7px;
    display: inline-flex;
    color: var(--hue);
  }
  .edge {
    position: absolute;
    inset: auto 0 0;
    height: 8px;
    cursor: ns-resize;
  }
  .now {
    position: absolute;
    left: calc(var(--gutter) + (100% - var(--gutter)) * var(--day) / 7);
    width: calc((100% - var(--gutter)) / 7);
    height: 1.5px;
    background: var(--accent);
    z-index: 2;
    pointer-events: none;
  }
  .now::before {
    content: "";
    position: absolute;
    left: -3px;
    top: -2.5px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }
  aside {
    flex: 0 0 208px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: auto;
    padding: 6px 2px 24px;
  }
  .loose {
    flex: none;
    padding: 8px 12px;
    border-radius: 8px;
    background: var(--accent-bg);
    color: var(--accent);
    font-size: 13px;
    line-height: 18px;
    cursor: grab;
    touch-action: none;
    transition: transform var(--quick);
  }
  .loose:hover {
    transform: translateY(-1px);
  }
  .actions {
    margin-top: 12px;
  }
  ul {
    margin: 8px 0 20px;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 12px;
    margin-bottom: 12px;
  }
  li .link:first-child {
    color: var(--text);
    text-align: left;
  }
  li p,
  li .track {
    width: 100%;
  }
  .all {
    width: 100%;
  }
</style>
