<script lang="ts">
  import { tick } from "svelte";
  import { fade, scale } from "svelte/transition";
  import { ui } from "../app/ui.svelte";
  import { dialog } from "../ui/dialog.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import SettingsView from "./SettingsView.svelte";

  /**
   * Settings float over the app, like Obsidian's, instead of being a tab: they never
   * get lost among notes, and closing them puts you back exactly where you were.
   */
  let panel = $state<HTMLElement>();
  let before: Element | null = null;

  $effect(() => {
    if (!ui.settingsOpen) return;
    before = document.activeElement;
    void tick().then(() => panel?.focus());
    return () => (before as HTMLElement | null)?.focus?.();
  });

  function close() {
    ui.settingsOpen = false;
  }

  /** Esc closes, unless a question or menu is open on top of the settings. */
  function onKey(event: KeyboardEvent) {
    if (!ui.settingsOpen || dialog.current || contextMenu.current) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }
</script>

<svelte:window onkeydowncapture={onKey} />

{#if ui.settingsOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" transition:fade={{ duration: 140 }} onclick={close}></div>
  <div
    class="panel"
    role="dialog"
    aria-modal="true"
    aria-label="Settings"
    tabindex="-1"
    bind:this={panel}
    transition:scale={{ duration: 160, start: 0.97 }}
  >
    <button class="ghost close" title="Close (Esc)" onclick={close}>
      <LucideIcon name="x" size={18} />
    </button>
    <SettingsView />
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgb(0 0 0 / 0.45);
    backdrop-filter: blur(2px);
  }
  .panel {
    position: fixed;
    z-index: 51;
    inset: 0;
    margin: auto;
    width: min(66rem, calc(100vw - 3rem));
    height: min(46rem, calc(100vh - 3rem));
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .panel:focus {
    outline: none;
  }
  .close {
    position: absolute;
    top: 0.8rem;
    right: 0.8rem;
    z-index: 1;
    display: inline-flex;
    padding: 0.35rem;
    color: var(--muted);
  }
  .close:hover {
    color: var(--text);
    background: var(--panel-2);
  }
</style>
