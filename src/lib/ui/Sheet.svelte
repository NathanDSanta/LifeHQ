<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { fade } from "svelte/transition";
  import LucideIcon from "./icons/LucideIcon.svelte";
  import { addLayer } from "./layers";
  import { grow } from "./motion";
  import { portal } from "./portal";

  /** A big window over the app, for what you visit and leave: settings, hobbies, the graph. */
  let {
    label,
    onclose,
    width = 920,
    height = 680,
    fit = false,
    children,
  }: {
    label: string;
    onclose: () => void;
    width?: number;
    height?: number;
    /** As tall as what's in it: for a short question instead of a page. */
    fit?: boolean;
    children: Snippet;
  } = $props();

  let box = $state<HTMLElement>();

  let remove = () => {};

  function close() {
    remove();
    onclose();
  }

  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    remove = addLayer(() => onclose());
    if (!box?.contains(document.activeElement)) box?.focus();
    return () => {
      remove();
      before?.focus?.();
    };
  });
</script>

<div use:portal>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="shade" transition:fade={{ duration: 160 }} onclick={close}></div>
  <div
    class="float"
    class:fit
    role="dialog"
    aria-modal="true"
    aria-label={label}
    tabindex="-1"
    bind:this={box}
    style:--w="{width}px"
    style:--h="{height}px"
    transition:grow={{ duration: 220 }}
  >
    <button class="ghost icon close" title="Close (Esc)" onclick={close}>
      <LucideIcon name="x" />
    </button>
    {@render children()}
  </div>
</div>

<style>
  .shade {
    position: fixed;
    inset: 0;
    z-index: 30;
    background: rgb(0 0 0 / 0.4);
  }
  .float {
    position: fixed;
    inset: 0;
    margin: auto;
    z-index: 31;
    width: min(var(--w), calc(100vw - 48px));
    height: min(var(--h), calc(100vh - 48px));
    border-radius: 18px;
    overflow: hidden;
  }
  .fit {
    height: fit-content;
    max-height: calc(100vh - 48px);
    padding: 24px;
    overflow: auto;
  }
  .float:focus {
    outline: none;
  }
  .close {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 5;
  }
</style>
