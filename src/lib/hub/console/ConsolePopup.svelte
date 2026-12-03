<script lang="ts">
  import { onMount, tick } from "svelte";
  import { fly } from "svelte/transition";
  import type { Skin } from "../skins";
  import type { ConsoleContext, ConsoleProgram } from "./programs";

  let {
    program,
    label,
    skin,
    ctx,
    onClose,
  }: {
    program: ConsoleProgram;
    label: string;
    skin: Skin;
    ctx: ConsoleContext;
    onClose: () => void;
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
    if (command === "exit" || command === "quit") return onClose();
    if (command === "clear") return void (lines = []);
    if (command === "help") return print([...program.help, "clear, exit"], "dim");
    print(await program.run(command, ctx));
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape") onClose();
  }
</script>

<div
  class="console"
  style:--bg={skin.consoleBg}
  style:--fg={skin.consoleText}
  style:--hl={skin.consoleAccent}
  transition:fly={{ y: 24, duration: 240 }}
>
  <header>
    <span class="dots"><i></i><i></i><i></i></span>
    <span>lifehq://{program.title.toLowerCase()} — {label}</span>
    <button class="close" onclick={onClose} aria-label="Close">×</button>
  </header>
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
    position: absolute;
    left: 50%;
    bottom: 6%;
    translate: -50% 0;
    width: min(40rem, 92vw);
    height: min(24rem, 55vh);
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--hl) 60%, transparent);
    border-radius: 12px;
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.4),
      0 0 40px color-mix(in srgb, var(--hl) 35%, transparent);
    font-family: var(--mono);
    font-size: 0.92rem;
    backdrop-filter: blur(8px);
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
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0.8rem;
    border-bottom: 1px solid color-mix(in srgb, var(--hl) 30%, transparent);
    color: var(--hl);
    font-size: 0.8rem;
  }
  .dots i {
    display: inline-block;
    width: 9px;
    height: 9px;
    margin-right: 4px;
    border-radius: 50%;
    background: var(--hl);
    opacity: 0.6;
  }
  .close {
    margin-left: auto;
    background: none;
    border: none;
    color: var(--fg);
    font-size: 1.2rem;
    padding: 0 0.3rem;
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
