<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { saveAll } from "../editor/editors";
  import { noteTitle } from "../fs/path";
  import { parseNote } from "../vault/frontmatter";
  import { formatDuration, parseDuration, parseRange } from "../vault/duration";
  import { notify } from "../cmdline/notify.svelte";
  import { dialog } from "../ui/dialog.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { findPlaces } from "../places/places";
  import { planner } from "../planner/plannerStore.svelte";
  import { minutesBetween, planWindow } from "../planner/schedule";
  import {
    PRIORITIES,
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

  /** Planned (or done) this week, from the plan. */
  function thisWeek(hobby: Hobby): number {
    if (!note) return 0;
    const id = `h-${hash(`${note.path}\n${hobby.name}`)}`;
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
      body: "It starts with 2 hours a week; change that on its card.",
      placeholder: "Guitar, climbing, drawing…",
      confirm: "Add hobby",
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

  function stop(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key === "Enter" && !(event.currentTarget instanceof HTMLTextAreaElement)) {
      (event.currentTarget as HTMLElement).blur();
    }
  }
</script>

<div class="hobbies">
  <header>
    <h1>Hobbies</h1>
    <span class="muted">
      {#if note}
        Kept in <button class="link" onclick={() => app.open(note!.path)}>
          {noteTitle(note.path)}
        </button>, one heading each. The planner finds their time every week.
      {:else}
        Add a hobby and the time you want for it each week; the planner fits it around your
        timetable.
      {/if}
    </span>
    <span class="spacer"></span>
    <button onclick={() => app.go("planner")}>
      <LucideIcon name="calendar-clock" size={14} /> Timetable
    </button>
    <button class="primary" onclick={add}>
      <LucideIcon name="sparkles" size={14} /> Add hobby
    </button>
  </header>

  {#if hobbies.length}
    <div class="cards">
      {#each hobbies as hobby (hobby.name)}
        {@const done = thisWeek(hobby)}
        <article class="card" class:editing={editing === hobby.name}>
          <div class="top">
            <h2>{hobby.name}</h2>
            <div class="tools">
              <button
                class="ghost icon"
                title={editing === hobby.name ? "Done" : "Edit"}
                onclick={() => (editing = editing === hobby.name ? null : hobby.name)}
              >
                <LucideIcon name={editing === hobby.name ? "square-check" : "pencil"} size={14} />
              </button>
              <button
                class="ghost icon"
                title="Show in the note"
                onclick={() => app.open(note!.path, hobby.line)}
              >
                <LucideIcon name="external-link" size={14} />
              </button>
            </div>
          </div>

          {#if editing === hobby.name}
            <textarea
              rows="2"
              placeholder="A line or two about it"
              value={hobby.description}
              onkeydown={stop}
              onchange={(e) =>
                change((c) =>
                  setHobbyDescription(
                    c,
                    hobby.name,
                    (e.currentTarget as HTMLTextAreaElement).value,
                  ),
                )}></textarea>
            <dl class="form">
              <dt>Each week</dt>
              <dd>
                <input
                  value={hobby.weekly ? formatDuration(hobby.weekly) : ""}
                  placeholder="3h"
                  onkeydown={stop}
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
                  onkeydown={stop}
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
                  onchange={(e) =>
                    setField(hobby, "when", (e.currentTarget as HTMLSelectElement).value)}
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
                  onchange={(e) =>
                    setField(hobby, "place", (e.currentTarget as HTMLSelectElement).value)}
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
                <label>
                  <input
                    type="checkbox"
                    checked={hobby.skippable}
                    onchange={(e) =>
                      setField(
                        hobby,
                        "skippable",
                        (e.currentTarget as HTMLInputElement).checked ? "yes" : "no",
                      )}
                  />
                  Leave it out when the week is full
                </label>
              </dd>
            </dl>
            <button class="ghost danger remove" onclick={() => remove(hobby)}>
              <LucideIcon name="trash-2" size={14} /> Remove
            </button>
          {:else}
            {#if hobby.description}<p class="description">{hobby.description}</p>{/if}
            <div class="chips">
              <span class="chip">{PRIORITIES.find((p) => p.value === hobby.priority)?.label}</span>
              {#if hobby.session}<span class="chip">
                  {formatDuration(hobby.session.min)}–{formatDuration(hobby.session.max)} each
                </span>{/if}
              {#if hobby.when.length}<span class="chip">
                  {hobby.when.map((w) => `${w}s`).join(" or ")}
                </span>{/if}
              {#if hobby.days.length}<span class="chip">
                  {hobby.days.join() === "6,7"
                    ? "weekends"
                    : hobby.days.join() === "1,2,3,4,5"
                      ? "weekdays"
                      : `${hobby.days.length} days`}
                </span>{/if}
              {#if hobby.place}<span class="chip">
                  <LucideIcon name="map-pin" size={11} />
                  {hobby.place}
                </span>{/if}
              {#if hobby.project}<span class="chip">
                  <LucideIcon name="folder-kanban" size={11} />
                  {hobby.project}
                </span>{/if}
              <span class="chip" class:must={!hobby.skippable}>
                {hobby.skippable ? "skippable" : "always"}
              </span>
            </div>
            {#if hobby.weekly}
              <div class="week">
                <span class="muted">This week</span>
                <span>
                  {formatDuration(done)}
                  <span class="muted">of {formatDuration(hobby.weekly)}</span>
                </span>
              </div>
              <span class="track">
                <span style:width="{Math.min(100, (done / hobby.weekly) * 100)}%"></span>
              </span>
            {:else}
              <p class="muted small">No weekly time yet: edit it to give it some.</p>
            {/if}
          {/if}
        </article>
      {/each}
    </div>
  {:else}
    <div class="empty">
      <LucideIcon name="sparkles" size={34} />
      <p>No hobbies yet.</p>
      <button class="primary" onclick={add}>Add your first hobby</button>
    </div>
  {/if}
</div>

<style>
  .hobbies {
    height: 100%;
    overflow: auto;
    padding: 1.25rem 1.5rem 2rem;
  }
  header {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-bottom: 1.25rem;
  }
  h1 {
    margin: 0;
    font-size: 1.5rem;
  }
  header button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    align-self: center;
  }
  .spacer {
    flex: 1;
  }
  .muted {
    color: var(--muted);
  }
  .small {
    font-size: 0.85rem;
    margin: 0;
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
    gap: 1rem;
    align-items: start;
  }
  .card {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    padding: 1rem 1.1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
  }
  .card.editing {
    border-color: color-mix(in srgb, var(--accent) 50%, var(--line));
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    font-size: 1.1rem;
  }
  .tools {
    display: flex;
    gap: 0.1rem;
  }
  .icon {
    padding: 0.3rem;
  }
  .description {
    margin: 0;
    color: var(--muted);
    font-size: 0.9rem;
    line-height: 1.45;
    white-space: pre-line;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    background: var(--panel-2);
    font-size: 0.78rem;
    color: var(--muted);
  }
  .chip.must {
    color: var(--accent);
  }
  .week {
    display: flex;
    justify-content: space-between;
    font-size: 0.88rem;
  }
  .track {
    height: 0.4rem;
    border-radius: 999px;
    background: var(--panel-2);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width var(--quick);
  }
  textarea {
    width: 100%;
    resize: vertical;
    font: inherit;
  }
  .form {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.35rem 0.8rem;
    align-items: center;
    margin: 0;
  }
  dt {
    font-size: 0.8rem;
    color: var(--muted);
  }
  dd {
    margin: 0;
  }
  dd input:not([type="checkbox"]),
  dd select {
    width: 100%;
  }
  .check label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
  }
  .remove {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .danger {
    color: var(--danger);
  }
  .empty {
    display: grid;
    place-items: center;
    gap: 0.5rem;
    padding: 4rem 0;
    color: var(--muted);
  }
</style>
