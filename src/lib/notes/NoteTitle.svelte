<script lang="ts">
  import { badName, moveEntry } from "../app/fileActions";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { addDays } from "../dashboard/calendar";
  import { activeEditor } from "../editor/editors";
  import { joinPath, noteTitle, parentOf } from "../fs/path";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { notify } from "../ui/notify.svelte";
  import Popover from "../ui/Popover.svelte";
  import { parseNote } from "../vault/frontmatter";
  import { diaryDay } from "../vault/tasks";
  import { saveField } from "./contactStore";
  import { unquote } from "./fields";
  import MonthPicker from "./MonthPicker.svelte";

  /** A note's name, renamed by typing over it; a day's date, which opens the month. */
  let { path }: { path: string } = $props();

  const iso = $derived(diaryDay(path));
  const date = $derived(iso ? new Date(`${iso}T12:00`) : null);
  const title = $derived(noteTitle(path));
  let heading = $state<HTMLElement>();
  let month = $state(false);

  // A new note starts with its name selected.
  $effect(() => {
    if (ui.naming !== path || !heading) return;
    heading.focus();
    getSelection()?.selectAllChildren(heading);
  });

  async function rename() {
    if (ui.naming === path) ui.naming = null;
    const name = heading?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    if (name === title) return;
    const to = joinPath(parentOf(path), `${name}.md`);
    const taken = to.toLowerCase() !== path.toLowerCase() && (await app.fileStore?.exists(to));
    const problem = badName(name) ?? (taken ? `There is already a note called ${name}` : null);
    if (problem) {
      if (heading) heading.textContent = title;
      return notify.show(problem, "warn");
    }
    const content = noteIndex.notes.find((n) => n.path === path)?.content ?? "";
    // A person's or project's own name goes along when it was the same.
    if (unquote(parseNote(content).fields.name ?? "") === title)
      await saveField(path, "name", name);
    await moveEntry(path, to);
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape" && heading) heading.textContent = title;
    if (event.key !== "Enter" && event.key !== "Escape" && event.key !== "ArrowDown") return;
    event.preventDefault();
    heading?.blur();
    activeEditor(path)?.focus();
  }
</script>

{#if date}
  <div class="day">
    <h1>
      <button bind:this={heading} title="Pick another day" onclick={() => (month = true)}>
        {date.toLocaleDateString(undefined, {
          weekday: "long",
          day: "numeric",
          month: "long",
          ...(date.getFullYear() !== new Date().getFullYear() && { year: "numeric" }),
        })}
      </button>
    </h1>
    <span class="step">
      <button
        class="ghost icon"
        aria-label="Previous day"
        onclick={() => app.openDay(addDays(date, -1))}
      >
        <LucideIcon name="chevron-left" />
      </button>
      <button
        class="ghost icon"
        aria-label="Next day"
        onclick={() => app.openDay(addDays(date, 1))}
      >
        <LucideIcon name="chevron-right" />
      </button>
    </span>
  </div>
  {#if month && heading}
    <Popover anchor={heading} width={280} label="Pick a day" onclose={() => (month = false)}>
      <MonthPicker {date} onpick={(d) => ((month = false), app.openDay(d))} />
    </Popover>
  {/if}
{:else}
  <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
  <h1
    bind:this={heading}
    contenteditable="plaintext-only"
    role="textbox"
    tabindex="0"
    aria-label="Title"
    spellcheck="false"
    onblur={rename}
    onkeydown={onKey}
  >
    {title}
  </h1>
{/if}

<style>
  h1 {
    font-size: 40px;
    line-height: 48px;
    letter-spacing: -0.015em;
    overflow-wrap: anywhere;
  }
  h1:focus {
    outline: none;
  }
  .day {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  h1 button {
    font: inherit;
    letter-spacing: inherit;
    text-align: left;
    padding: 0;
    background: none;
  }
  h1 button:hover:not(:disabled) {
    background: none;
  }
  h1 button:active:not(:disabled) {
    transform: none;
  }
  .step {
    display: flex;
    flex: none;
    opacity: 0;
    transition: opacity var(--quick);
  }
  .day:hover .step,
  .step:focus-within {
    opacity: 1;
  }
  @media (hover: none) {
    .step {
      opacity: 1;
    }
  }
</style>
