<script lang="ts">
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import { ui } from "../app/ui.svelte";
  import { PRIORITIES } from "../planner/items";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { addLayer } from "../ui/layers";
  import { rise } from "../ui/motion";
  import { formatDuration } from "../vault/duration";
  import { parseQuick, type TokenKind } from "./quickAdd";
  import { addEntry, addNote, addTask, projectNamed, type AddKind } from "./save";

  /** One line, read as you type: the day, the length and the priority light up in it. */
  const KINDS: { id: AddKind; label: string; icon: string; placeholder: string }[] = [
    {
      id: "task",
      label: "Task",
      icon: "square-check",
      placeholder: "Finish the lab report friday 2h high",
    },
    { id: "diary", label: "Diary", icon: "notebook-pen", placeholder: "What happened?" },
    { id: "note", label: "Note", icon: "file-text", placeholder: "Title of the note" },
  ];

  let text = $state(ui.quickAdd ?? "");
  let kind = $state<AddKind>("task");
  let ignored = $state<TokenKind[]>([]);
  let field = $state<HTMLInputElement>();
  let mirror = $state<HTMLElement>();

  const task = $derived(parseQuick(text, new Date(), ignored));
  const project = $derived(projectNamed(task.project));
  const now = $derived(KINDS.find((k) => k.id === kind)!);

  /** The line cut into plain and recognised parts, to paint behind the text. */
  const parts = $derived.by(() => {
    const out: { text: string; on: boolean }[] = [];
    let at = 0;
    for (const token of kind === "task" ? task.tokens : []) {
      out.push({ text: text.slice(at, token.from), on: false });
      out.push({ text: text.slice(token.from, token.to), on: true });
      at = token.to;
    }
    return [...out, { text: text.slice(at), on: false }];
  });

  const chips = $derived<{ kind: TokenKind; icon: string; label: string }[]>(
    kind !== "task"
      ? []
      : [
          ...(task.due
            ? [{ kind: "due" as const, icon: "calendar-days", label: dayName(task.due) }]
            : []),
          ...(task.minutes
            ? [{ kind: "length" as const, icon: "timer", label: formatDuration(task.minutes) }]
            : []),
          ...(task.priority
            ? [
                {
                  kind: "priority" as const,
                  icon: "flag",
                  label: PRIORITIES.find((p) => p.id === task.priority)?.label ?? task.priority,
                },
              ]
            : []),
          ...(task.skippable
            ? [{ kind: "skippable" as const, icon: "skip-forward", label: "Skippable" }]
            : []),
          ...(task.project
            ? [
                {
                  kind: "project" as const,
                  icon: "folder-kanban",
                  label: project?.name ?? `No project “${task.project}”`,
                },
              ]
            : []),
        ],
  );

  onMount(() => {
    field?.focus();
    return addLayer(close);
  });

  function close() {
    ui.quickAdd = null;
  }

  function dayName(iso: string): string {
    return new Date(`${iso}T12:00`).toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Tab") {
      event.preventDefault();
      const at = KINDS.findIndex((k) => k.id === kind);
      kind = KINDS[(at + (event.shiftKey ? 2 : 1)) % KINDS.length].id;
    } else if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      void submit(event.ctrlKey);
    }
  }

  /** Ctrl+Enter keeps the window open for the next one. */
  async function submit(another: boolean) {
    const line = text;
    if (!(kind === "task" ? task.title : line.trim())) return;
    const wanted = task;
    text = "";
    ignored = [];
    if (!another || kind === "note") close();
    if (kind === "task") await addTask(wanted);
    else if (kind === "diary") await addEntry(line);
    else await addNote(line);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="shade" transition:fade={{ duration: 120 }} onclick={close}></div>
<div class="box float" role="dialog" aria-modal="true" aria-label="Add" transition:rise>
  <div class="line">
    <div class="mirror" aria-hidden="true" bind:this={mirror}>
      {#each parts as part, i (i)}<span class:on={part.on}>{part.text}</span>{/each}
    </div>
    <input
      bind:this={field}
      bind:value={text}
      placeholder={now.placeholder}
      aria-label={now.label}
      spellcheck="false"
      onkeydown={onKey}
      oninput={() => (ignored = text ? ignored : [])}
      onscroll={() => mirror && field && (mirror.scrollLeft = field.scrollLeft)}
    />
  </div>
  <div class="foot">
    <div class="kinds" role="radiogroup" aria-label="What to add">
      {#each KINDS as option (option.id)}
        <button
          class="ghost"
          role="radio"
          aria-checked={kind === option.id}
          class:on={kind === option.id}
          onclick={() => ((kind = option.id), field?.focus())}
        >
          <LucideIcon name={option.icon} size={14} />
          {option.label}
        </button>
      {/each}
    </div>
    {#each chips as chip (chip.kind)}
      <button
        class="chip"
        title="Leave it as words"
        in:rise={{ duration: 160, y: 4 }}
        onclick={() => ((ignored = [...ignored, chip.kind]), field?.focus())}
      >
        <LucideIcon name={chip.icon} size={14} />
        {chip.label}
        <LucideIcon name="x" size={12} />
      </button>
    {/each}
    <button class="primary" onclick={() => submit(false)}>Add</button>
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
    top: 20vh;
    left: 0;
    right: 0;
    margin: 0 auto;
    width: min(600px, calc(100vw - 32px));
    padding: 8px;
  }
  .line {
    position: relative;
    height: 52px;
  }
  .line input,
  .mirror {
    position: absolute;
    inset: 0;
    width: 100%;
    padding: 0 12px;
    font-size: 18px;
    line-height: 52px;
    letter-spacing: 0;
  }
  .line input {
    background: none;
    box-shadow: none;
  }
  .mirror {
    white-space: pre;
    overflow: hidden;
    color: transparent;
    pointer-events: none;
  }
  .mirror .on {
    padding: 4px 0;
    border-radius: 5px;
    background: var(--accent-bg);
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 4px;
  }
  .kinds {
    display: flex;
    margin-right: 6px;
  }
  .kinds button {
    padding: 0 10px;
    color: var(--muted);
  }
  .kinds button.on {
    color: var(--text);
    background: var(--panel-2);
  }
  .chip {
    padding: 0 8px;
    gap: 6px;
    color: var(--accent);
    background: var(--accent-bg);
    font-size: 13px;
  }
  .primary {
    margin-left: auto;
  }
</style>
