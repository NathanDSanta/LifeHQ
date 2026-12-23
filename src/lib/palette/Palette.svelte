<script lang="ts">
  import { onMount, tick } from "svelte";
  import { fade } from "svelte/transition";
  import { openOrCreate } from "../app/create";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { noteTitle, parentOf } from "../fs/path";
  import { ACTIONS } from "../keys/actions";
  import { keys } from "../keys/keys.svelte";
  import { noteIcons } from "../sidebar/icons.svelte";
  import { defaultNoteIcon } from "../sidebar/noteIcons";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { addLayer } from "../ui/layers";
  import { rise } from "../ui/motion";
  import { diaryDay } from "../vault/tasks";
  import { workspace } from "../workspace/workspace.svelte";
  import { findDate } from "./dates";
  import { firstParagraph, searchNotes } from "./search";

  /** Find or do: notes, pages, actions and days, all from one line. */
  interface Row {
    icon: string;
    label: string;
    detail?: string;
    keys?: string;
    /** The note it opens, so Ctrl+Enter can open it beside this one. */
    path?: string;
    run: () => unknown;
  }

  let query = $state(ui.palette ?? "");
  let selected = $state(0);
  let field = $state<HTMLInputElement>();
  let list = $state<HTMLElement>();

  onMount(() => {
    field?.focus();
    return addLayer(close);
  });

  function noteRow(path: string, detail?: string): Row {
    const day = diaryDay(path);
    return {
      icon: noteIcons.chosen[path] ?? defaultNoteIcon(path),
      label: day ? longDay(new Date(`${day}T12:00`)) : noteTitle(path),
      detail: detail ?? (day ? "Diary" : parentOf(path)),
      path,
      run: () => app.open(path),
    };
  }

  const actionRow = (a: (typeof ACTIONS)[number]): Row => ({
    icon: a.icon,
    label: a.desc,
    keys: keys.hint(a.id),
    run: a.run,
  });

  function longDay(date: Date): string {
    return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  }

  const groups = $derived.by((): { title: string; rows: Row[] }[] => {
    const q = query.trim().toLowerCase();
    const actions = ACTIONS.filter((a) => a.id !== "palette.open");
    if (!q) {
      const recent = workspace.recent.filter(
        (p) => p !== workspace.activePath && noteIndex.notes.some((n) => n.path === p),
      );
      return [
        { title: "Recent", rows: recent.slice(0, 5).map((p) => noteRow(p)) },
        { title: "Do", rows: actions.slice(0, 5).map(actionRow) },
      ].filter((g) => g.rows.length);
    }
    const day = findDate(q, new Date());
    const notes = searchNotes(noteIndex.notes, q, 7);
    const does = actions
      .filter((a) =>
        q.split(/\s+/).every((word) => ` ${a.desc.toLowerCase()}`.includes(` ${word}`)),
      )
      .sort((a, b) => rank(a.desc, q) - rank(b.desc, q))
      .slice(0, 5);
    const exact = noteIndex.resolve(q);
    return [
      {
        title: "Days",
        rows:
          day && day.to - day.from === q.length
            ? [
                {
                  icon: "notebook-pen",
                  label: longDay(new Date(`${day.date}T12:00`)),
                  detail: "Diary",
                  run: () => app.openDay(new Date(`${day.date}T12:00`)),
                },
              ]
            : [],
      },
      { title: "Notes", rows: notes.map((n) => noteRow(n.path, contextOf(n.path, q))) },
      { title: "Do", rows: does.map(actionRow) },
      {
        title: "Make",
        rows: [
          ...(exact
            ? []
            : [
                {
                  icon: "file-plus",
                  label: `New note “${query.trim()}”`,
                  run: () => openOrCreate(query),
                },
              ]),
          {
            icon: "square-check",
            label: `Add task “${query.trim()}”`,
            run: () => (ui.quickAdd = query),
          },
        ],
      },
    ].filter((g) => g.rows.length);
  });
  const rows = $derived(groups.flatMap((g) => g.rows));

  function rank(desc: string, q: string): number {
    const at = desc.toLowerCase().indexOf(q);
    return at === -1 ? 99 : at;
  }

  /** The line of the note that matched, when it wasn't the title. */
  function contextOf(path: string, q: string): string | undefined {
    if (noteTitle(path).toLowerCase().includes(q)) return undefined;
    const content = noteIndex.notes.find((n) => n.path === path)?.content ?? "";
    const line = content.split("\n").find((l) => l.toLowerCase().includes(q));
    return line && firstParagraph(line, 80);
  }

  function close() {
    ui.palette = null;
  }

  function run(row: Row | undefined, beside = false) {
    if (!row) return;
    close();
    if (beside && row.path) workspace.openSplit({ kind: "note", path: row.path });
    else void row.run();
  }

  async function onKey(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && rows.length) {
      event.preventDefault();
      selected = (selected + step + rows.length) % rows.length;
      await tick();
      list?.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      run(rows[selected], event.ctrlKey || event.metaKey);
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="shade" transition:fade={{ duration: 120 }} onclick={close}></div>
<div class="box float" role="dialog" aria-modal="true" aria-label="Find or do" transition:rise>
  <label class="search">
    <LucideIcon name="search" />
    <input
      bind:this={field}
      bind:value={query}
      placeholder="Find a note, or do something"
      role="combobox"
      aria-expanded="true"
      aria-controls="palette-list"
      aria-activedescendant="palette-{selected}"
      spellcheck="false"
      onkeydown={onKey}
      oninput={() => (selected = 0)}
    />
  </label>
  <div class="list" id="palette-list" role="listbox" bind:this={list}>
    {#each groups as group (group.title)}
      <h3>{group.title}</h3>
      {#each group.rows as row (row.path ?? row.label)}
        {@const index = rows.indexOf(row)}
        <button
          class="ghost row"
          id="palette-{index}"
          role="option"
          aria-selected={index === selected}
          class:sel={index === selected}
          tabindex="-1"
          onmousemove={() => (selected = index)}
          onclick={(e) => run(row, e.ctrlKey || e.metaKey)}
        >
          <LucideIcon name={row.icon} />
          <span class="label">{row.label}</span>
          {#if row.detail}<span class="detail">{row.detail}</span>{/if}
          {#if row.keys}<kbd>{row.keys}</kbd>{/if}
        </button>
      {/each}
    {/each}
  </div>
</div>

<style>
  .shade {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgb(0 0 0 / 0.3);
  }
  .box {
    position: fixed;
    z-index: 51;
    top: 14vh;
    left: 0;
    right: 0;
    margin: 0 auto;
    width: min(600px, calc(100vw - 32px));
    max-height: 64vh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 20px;
    height: 56px;
    flex: none;
    color: var(--muted);
    border-bottom: 1px solid var(--line);
  }
  input {
    flex: 1;
    padding: 0;
    background: none;
    box-shadow: none;
    font-size: 16px;
    color: var(--text);
  }
  .list {
    overflow: auto;
    padding: 8px;
  }
  h3 {
    padding: 8px 12px 4px;
    font-size: 12px;
    line-height: 16px;
    color: var(--muted);
  }
  .row {
    width: 100%;
    height: 36px;
    padding: 0 12px;
    gap: 12px;
    justify-content: flex-start;
    color: var(--soft);
    transition: none;
  }
  .row.sel {
    background: var(--panel-2);
    color: var(--text);
  }
  .label {
    flex: none;
    max-width: 65%;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    flex: 1;
    min-width: 0;
    text-align: right;
    font-size: 13px;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  kbd {
    margin-left: auto;
    background: none;
  }
</style>
