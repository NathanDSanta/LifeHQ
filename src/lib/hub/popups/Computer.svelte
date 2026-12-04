<script lang="ts">
  import { PROGRAMS, type ConsoleContext, type ProgramId } from "../console/programs";
  import Terminal from "./Terminal.svelte";

  /** The desk computer: a little terminal that can run each of the text programs. */
  let { ctx, onExit }: { ctx: ConsoleContext; onExit: () => void } = $props();

  const APPS: { id: ProgramId; label: string }[] = [
    { id: "diary", label: "diary" },
    { id: "tasks", label: "tasks" },
    { id: "notes", label: "notes" },
    { id: "music", label: "music" },
  ];
  let running = $state<ProgramId>("diary");
</script>

<div class="computer">
  <div class="taskbar">
    {#each APPS as app (app.id)}
      <button class:on={running === app.id} onclick={() => (running = app.id)}>{app.label}</button>
    {/each}
  </div>
  <div class="screen">
    {#key running}
      <Terminal program={PROGRAMS[running]} {ctx} {onExit} />
    {/key}
  </div>
</div>

<style>
  .computer {
    height: 100%;
    display: flex;
    flex-direction: column;
    font-family: var(--mono);
  }
  .taskbar {
    display: flex;
    gap: 0.2rem;
    padding: 0.35rem 0.6rem;
    background: color-mix(in srgb, var(--hl) 10%, transparent);
  }
  .taskbar button {
    background: transparent;
    border: none;
    color: var(--fg);
    font: inherit;
    font-size: 0.8rem;
    padding: 0.15rem 0.6rem;
    opacity: 0.65;
  }
  .taskbar button.on {
    opacity: 1;
    color: var(--hl);
    text-decoration: underline;
  }
  .screen {
    flex: 1;
    min-height: 0;
  }
</style>
