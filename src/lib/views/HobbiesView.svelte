<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { saveAll } from "../editor/editors";
  import { noteTitle } from "../fs/path";
  import { parseNote } from "../vault/frontmatter";
  import { formatDuration, parseDuration, parseRange } from "../vault/duration";
  import { notify } from "../ui/notify.svelte";
  import { dialog } from "../ui/dialog.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import Popover from "../ui/Popover.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { findPlaces } from "../places/places";
  import { planner } from "../planner/plannerStore.svelte";
  import { minutesBetween, planWindow } from "../planner/schedule";
  import {
    NORMAL,
    PRIORITIES,
    priorityLabel,
    addHobby,
    hash,
    hobbiesTemplate,
    readHobbies,
    removeHobby,
    setHobbyDescription,
    setHobbyField,
    type Daypart,
    type Hobby,
    type HobbyField,
  } from "../planner/items";

  /**
   * Your hobbies as cards. They all live in one note (Hobbies.md, `type: hobbies`), one
   * heading each, so you can also just write them there; the cards edit that note.
   */
  const note = $derived(
    noteIndex.notes.find((n) => clean(parseNote(n.content).fields.type ?? "") === "hobbies") ??
      null,
  );
  const hobbies = $derived(note ? readHobbies(note.content) : []);
  const projects = $derived(
    noteIndex.notes.filter((n) => clean(parseNote(n.content).fields.type ?? "") === "project"),
  );
  const places = $derived(findPlaces(noteIndex.notes));
  let editing = $state<string | null>(null);

  const WHEN: { value: string; label: string }[] = [
    { value: "", label: "Any time" },
    { value: "mornings", label: "Mornings" },
    { value: "afternoons", label: "Afternoons" },
    { value: "evenings", label: "Evenings" },
    { value: "afternoons, evenings", label: "Afternoons or evenings" },
  ];

  const idOf = (hobby: Hobby) => `h-${hash(`${note?.path}\n${hobby.name}`)}`;

  /** Planned (or done) this week, from the plan. */
  function thisWeek(hobby: Hobby): number {
    if (!note) return 0;
    const id = idOf(hobby);
    const { from } = planWindow(new Date());
    const end = from.getTime() + 7 * 86_400_000;
    return (planner.plan?.blocks ?? [])
      .filter((b) => b.item === id && b.kind === "hobby")
      .filter((b) => Date.parse(b.start) >= from.getTime() && Date.parse(b.start) < end)
      .reduce((sum, b) => sum + minutesBetween(b.start, b.end), 0);
  }

  async function change(edit: (content: string) => string) {
    if (!note || !app.vault) return;
    await saveAll();
    const content = await app.vault.read(note.path);
    const next = edit(content);
    if (next === content) return;
    await app.vault.save(note.path, next);
    await noteIndex.reload();
    app.changed();
  }

  function setField(hobby: Hobby, key: HobbyField, value: string) {
    void change((content) => setHobbyField(content, hobby.name, key, value));
  }

  function setDuration(hobby: Hobby, key: "weekly" | "session", event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const value = input.value.trim();
    const ok = key === "weekly" ? parseDuration(value) : parseRange(value);
    if (value && !ok) {
      return notify.show(
        key === "weekly" ? "Write it like 3h or 90m" : "Write it like 45m-1h30",
        "warn",
      );
    }
    setField(hobby, key, value);
  }

  async function add() {
    const name = await dialog.prompt({
      title: "New hobby",
      body: "It starts with 2 hours a week.",
      placeholder: "Guitar, climbing, drawing…",
      confirm: "Add",
    });
    if (!name?.trim() || !app.vault) return;
    if (hobbies.some((h) => h.name.toLowerCase() === name.trim().toLowerCase())) {
      return notify.show(`You already have ${name.trim()}`, "warn");
    }
    if (!note) {
      await app.vault.save("Hobbies.md", addHobby(hobbiesTemplate(), name));
      await noteIndex.reload();
      app.changed();
    } else await change((content) => addHobby(content, name));
    editing = name.trim();
  }

  async function remove(hobby: Hobby) {
    const sure = await dialog.confirm({
      title: `Remove ${hobby.name}?`,
      body: "Its heading and everything under it leave the hobbies note. Undo with Ctrl+Z there.",
      confirm: "Remove",
      danger: true,
    });
    if (sure) await change((content) => removeHobby(content, hobby.name));
  }

  function link(path: string): string {
    return `[[${noteTitle(path)}]]`;
  }

  function whenValue(when: Daypart[]): string {
    return when.map((w) => `${w}s`).join(", ");
  }

  function clean(value: string): string {
    return value
      .replace(/^["']|["']$/g, "")
      .trim()
      .toLowerCase();
  }

  /** "High priority · 45m–1h 30m · evenings · Gym": how it is planned, in one line. */
  function facts(hobby: Hobby): string {
    const days = hobby.days.join();
    return [
      hobby.priority !== NORMAL && `${priorityLabel(hobby.priority)} priority`,
      hobby.session &&
        `${formatDuration(hobby.session.min)} to ${formatDuration(hobby.session.max)} each`,
      hobby.when.map((w) => `${w}s`).join(" or "),
      days === "6,7"
        ? "weekends"
        : days === "1,2,3,4,5"
          ? "weekdays"
          : days && `${hobby.days.length} days`,
      hobby.place && `at ${hobby.place}`,
      hobby.project && `for ${hobby.project}`,
      hobby.skippable && "skippable",
    ]
      .filter(Boolean)
      .join(" · ");
  }

  function menu(event: MouseEvent, hobby: Hobby) {
    contextMenu.show(event, [
      { label: "Edit", icon: "pencil", run: () => edit(hobby) },
      {
        label: "Show in the note",
        icon: "file-text",
        run: () => app.open(note!.path, hobby.line),
      },
      {
        label: "Skip this week",
        icon: "skip-forward",
        run: () => planner.skip(idOf(hobby), planWindow(new Date()).from),
      },
      "-",
      { label: "Remove", icon: "trash-2", danger: true, run: () => remove(hobby) },
    ]);
  }

  function edit(hobby: Hobby) {
    editing = hobby.name;
  }
</script>

<div class="view">
  <header class="view-head">
    <div>
      <h1>Hobbies</h1>
      <p>
        {#if note}
          <button class="link" onclick={() => app.open(note!.path)}>Kept in one note</button>, and
          planned every week
        {:else}
          Say how much time you want for each one, and the week makes room for it
        {/if}
      </p>
    </div>
    <button class="ghost add" onclick={add}><LucideIcon name="plus" /> New hobby</button>
  </header>

  <ul>
    {#each hobbies as hobby (hobby.name)}
      {@const done = thisWeek(hobby)}
      <li>
        <button
          class="ghost row"
          data-hobby={hobby.name}
          onclick={() => edit(hobby)}
          oncontextmenu={(e) => menu(e, hobby)}
        >
          <span class="name">{hobby.name}</span>
          <span class="time">
            {hobby.weekly
              ? `${formatDuration(done)} of ${formatDuration(hobby.weekly)} this week`
              : "No weekly time yet"}
          </span>
          <span class="facts">{hobby.description || facts(hobby)}</span>
          {#if hobby.weekly}
            <span class="track">
              <span style:transform="scaleX({Math.min(1, done / hobby.weekly)})"></span>
            </span>
          {/if}
        </button>
      </li>
    {/each}
  </ul>
</div>

{#each hobbies.filter((h) => h.name === editing) as hobby (hobby.name)}
  {@const anchor = document.querySelector(`[data-hobby="${CSS.escape(hobby.name)}"]`)}
  {#if anchor}
    <Popover {anchor} width={380} label={hobby.name} onclose={() => (editing = null)}>
      <h2>{hobby.name}</h2>
      <textarea
        rows="2"
        placeholder="A line or two about it"
        value={hobby.description}
        onchange={(e) =>
          change((c) =>
            setHobbyDescription(c, hobby.name, (e.currentTarget as HTMLTextAreaElement).value),
          )}></textarea>
      <dl class="props">
        <dt>Each week</dt>
        <dd>
          <input
            value={hobby.weekly ? formatDuration(hobby.weekly) : ""}
            placeholder="3h"
            onchange={(e) => setDuration(hobby, "weekly", e)}
          />
        </dd>
        <dt>Each time</dt>
        <dd>
          <input
            value={hobby.session
              ? `${formatDuration(hobby.session.min)}-${formatDuration(hobby.session.max)}`
              : ""}
            placeholder="45m-1h30"
            onchange={(e) => setDuration(hobby, "session", e)}
          />
        </dd>
        <dt>Priority</dt>
        <dd>
          <select
            value={PRIORITIES.find((p) => p.value === hobby.priority)?.id}
            onchange={(e) =>
              setField(hobby, "priority", (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each PRIORITIES as p (p.id)}<option value={p.id}>{p.label}</option>{/each}
          </select>
        </dd>
        <dt>When</dt>
        <dd>
          <select
            value={whenValue(hobby.when)}
            onchange={(e) => setField(hobby, "when", (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each WHEN as option (option.value)}<option value={option.value}>
                {option.label}
              </option>{/each}
          </select>
        </dd>
        <dt>Days</dt>
        <dd>
          <select
            value={hobby.days.join() === "6,7"
              ? "weekends"
              : hobby.days.join() === "1,2,3,4,5"
                ? "weekdays"
                : hobby.days.length
                  ? "custom"
                  : ""}
            onchange={(e) =>
              setField(
                hobby,
                "days",
                (e.currentTarget as HTMLSelectElement).value === "custom"
                  ? "mon, wed, fri"
                  : (e.currentTarget as HTMLSelectElement).value,
              )}
          >
            <option value="">Any day</option>
            <option value="weekdays">Weekdays</option>
            <option value="weekends">Weekends</option>
            <option value="custom">Some days (in the note)</option>
          </select>
        </dd>
        <dt>Where</dt>
        <dd>
          <select
            value={hobby.place
              ? link(
                  places.find(
                    (p) =>
                      p.name.toLowerCase() === hobby.place!.toLowerCase() ||
                      noteTitle(p.path).toLowerCase() === hobby.place!.toLowerCase(),
                  )?.path ?? "",
                )
              : ""}
            onchange={(e) => setField(hobby, "place", (e.currentTarget as HTMLSelectElement).value)}
          >
            <option value="">At home</option>
            {#each places as place (place.path)}<option value={link(place.path)}>
                {place.name}{place.trip ? "" : " (no trip set)"}
              </option>{/each}
          </select>
        </dd>
        <dt>Project</dt>
        <dd>
          <select
            value={hobby.project ? `[[${hobby.project}]]` : ""}
            onchange={(e) =>
              setField(hobby, "project", (e.currentTarget as HTMLSelectElement).value)}
          >
            <option value="">None</option>
            {#each projects as project (project.path)}<option value={link(project.path)}>
                {noteTitle(project.path)}
              </option>{/each}
          </select>
        </dd>
        <dt>Skippable</dt>
        <dd class="check">
          <input
            type="checkbox"
            class="switch"
            title="Leave it out when the week is full"
            checked={hobby.skippable}
            onchange={(e) =>
              setField(
                hobby,
                "skippable",
                (e.currentTarget as HTMLInputElement).checked ? "yes" : "no",
              )}
          />
        </dd>
      </dl>
    </Popover>
  {/if}
{/each}

<style>
  .view {
    padding: 32px 40px;
  }
  .add {
    margin-right: 32px;
  }
  ul {
    margin: 0 -12px;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 24px;
    width: 100%;
    padding: 12px;
    text-align: left;
  }
  .name {
    font-size: 15px;
    color: var(--text);
  }
  .time {
    font-size: 13px;
    color: var(--muted);
  }
  .facts {
    grid-column: 1 / -1;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row .track {
    grid-column: 1 / -1;
    height: 2px;
    margin-top: 6px;
  }
  .row .track span {
    background: var(--hobby);
  }
  textarea {
    width: 100%;
    margin: 12px 0;
  }
  .check {
    padding: 6px 10px;
  }
</style>
