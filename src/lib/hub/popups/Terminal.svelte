<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { ConsoleContext, ConsoleProgram } from "../console/programs";

  /** A little text console running one program, in the room's skin colours. */
  let {
    program,
    ctx,
    onExit,
  }: {
    program: ConsoleProgram;
    ctx: ConsoleContext;
    onExit: () => void;
  } = $props();
  interface Line {
    text: string;
    kind: "out" | "in" | "dim";
  }

  let lines = $state<Line[]>([]);
  let input = $state("");
  let field = $state<HTMLInputElement>();
  let screen = $state<HTMLElement>();

  onMount(async () => {
    print(["Type 'help' for commands, 'exit' to leave."], "dim");
    print(await program.start(ctx));
    field?.focus();
  });

  async function print(texts: string[], kind: Line["kind"] = "out") {
    lines = [...lines, ...texts.map((text) => ({ text, kind }))];
    await tick();
    screen?.scrollTo({ top: screen.scrollHeight });
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const command = input.trim();
    input = "";
    if (!command) return;
    print([`> ${command}`], "in");
    if (command === "exit" || command === "quit") return onExit();
    if (command === "clear") return void (lines = []);
    if (command === "help") return print([...program.help, "clear, exit"], "dim");
    print(await program.run(command, ctx));
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape") onExit();
  }
</script>

<div class="console">
  <div class="screen" bind:this={screen}>
    {#each lines as line, i (i)}
      <div class="line {line.kind}">{line.text}</div>
    {/each}
  </div>
  <form onsubmit={submit}>
    <span class="prompt">❯</span>
    <!-- svelte-ignore a11y_autofocus -->
    <input bind:this={field} bind:value={input} onkeydown={onKey} spellcheck="false" autofocus />
  </form>
</div>

<style>
  .console {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--fg);
    font-family: var(--mono);
    font-size: 0.92rem;
    overflow: hidden;
  }
  /* Faint scanlines for the retro console feel. */
  .console::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: repeating-linear-gradient(transparent 0 2px, rgb(0 0 0 / 0.12) 2px 3px);
  }
  .screen {
    flex: 1;
    overflow: auto;
    padding: 0.8rem 1rem;
    line-height: 1.55;
  }
  .line {
    white-space: pre-wrap;
    animation: type 160ms steps(8, end);
  }
  .line.in {
    color: var(--hl);
  }
  .line.dim {
    opacity: 0.6;
  }
  @keyframes type {
    from {
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0 0 0 0);
    }
  }
  form {
    display: flex;
    gap: 0.5rem;
    padding: 0.6rem 1rem;
    border-top: 1px solid color-mix(in srgb, var(--hl) 30%, transparent);
  }
  .prompt {
    color: var(--hl);
  }
  input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--fg);
    font: inherit;
    padding: 0;
    caret-color: var(--hl);
  }
  input:focus {
    outline: none;
  }
</style>
