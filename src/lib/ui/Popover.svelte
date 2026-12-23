<script lang="ts">
  import { onMount, tick, type Snippet } from "svelte";
  import { addLayer } from "./layers";
  import { grow } from "./motion";
  import { portal } from "./portal";

  /** A small window next to what opened it. Esc or a click outside closes it. */
  let {
    anchor,
    onclose,
    width = 320,
    side = "below",
    label,
    children,
  }: {
    anchor: Element | DOMRect;
    onclose: () => void;
    width?: number;
    side?: "below" | "above" | "right";
    label: string;
    children: Snippet;
  } = $props();

  let box = $state<HTMLElement>();
  let at = $state({ x: -9999, y: 0, origin: "top left" });

  let remove = () => {};

  function close() {
    remove();
    onclose();
  }

  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    remove = addLayer(() => onclose());
    void tick().then(() => {
      place();
      if (!box?.contains(document.activeElement)) box?.focus();
    });
    const sizes = new ResizeObserver(place);
    if (box) sizes.observe(box);
    return () => {
      remove();
      sizes.disconnect();
      before?.focus?.();
    };
  });

  /** Next to the anchor, flipped or nudged so all of it is on screen. */
  function place() {
    if (!box) return;
    const from = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor;
    const { offsetWidth: w, offsetHeight: h } = box;
    const room = { w: window.innerWidth - 8, h: window.innerHeight - 8 };
    let x = side === "right" ? from.right + 8 : from.left;
    let y = side === "right" ? from.top : side === "above" ? from.top - h - 8 : from.bottom + 8;
    const flipX = side === "right" && x + w > room.w;
    const flipY = side === "below" && y + h > room.h && from.top - h - 8 > 8;
    if (flipX) x = from.left - w - 8;
    if (flipY) y = from.top - h - 8;
    x = Math.max(8, Math.min(x, room.w - w));
    y = Math.max(8, Math.min(y, room.h - h));
    at = {
      x,
      y,
      origin: `${y < from.top && side !== "right" ? "bottom" : "top"} ${flipX ? "right" : "left"}`,
    };
  }
</script>

<svelte:window onresize={place} />

<div use:portal>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="outside" onclick={close} oncontextmenu={(e) => (e.preventDefault(), close())}></div>
  <div
    class="float"
    role="dialog"
    aria-label={label}
    tabindex="-1"
    bind:this={box}
    style:left="{at.x}px"
    style:top="{at.y}px"
    style:width="{width}px"
    style:transform-origin={at.origin}
    transition:grow
  >
    {@render children()}
  </div>
</div>

<style>
  .outside {
    position: fixed;
    inset: 0;
    z-index: 40;
  }
  .float {
    position: fixed;
    z-index: 41;
    max-width: calc(100vw - 16px);
    max-height: calc(100vh - 16px);
    overflow: auto;
    padding: 16px;
    /* It is drawn from inside a note, whose text size it must not take. */
    font: 14px/20px var(--font);
  }
  .float:focus {
    outline: none;
  }
</style>
