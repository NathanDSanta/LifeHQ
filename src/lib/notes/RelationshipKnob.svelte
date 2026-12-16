<script lang="ts">
  import { clampLevel, RELATIONSHIP_MAX } from "./contact";

  /** A ring with a number: drag up or down (or scroll, or use the arrow keys) to change it. */
  let { value, onchange }: { value: number; onchange: (value: number) => void } = $props();

  const STEP_PX = 14;
  const R = 26;
  const LENGTH = 2 * Math.PI * R;
  let shown = $state(0);
  let drag: { y: number; start: number } | null = null;

  $effect(() => {
    if (!drag) shown = value;
  });

  function set(next: number) {
    shown = clampLevel(next);
  }

  function commit() {
    if (shown !== value) onchange(shown);
  }

  function down(event: PointerEvent) {
    drag = { y: event.clientY, start: shown };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    if (drag) set(drag.start + Math.round((drag.y - event.clientY) / STEP_PX));
  }

  function up() {
    if (!drag) return;
    drag = null;
    commit();
  }

  function wheel(event: WheelEvent) {
    event.preventDefault();
    set(shown + (event.deltaY < 0 ? 1 : -1));
    commit();
  }

  function key(event: KeyboardEvent) {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    set(shown + step);
    commit();
  }
</script>

<div
  class="knob"
  role="slider"
  tabindex="0"
  aria-label="Relationship level"
  aria-valuemin={0}
  aria-valuemax={RELATIONSHIP_MAX}
  aria-valuenow={shown}
  title="Drag up or down to change"
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={up}
  onwheel={wheel}
  onkeydown={key}
>
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <circle class="track" cx="32" cy="32" r={R} />
    <circle
      class="fill"
      cx="32"
      cy="32"
      r={R}
      stroke-dasharray={LENGTH}
      stroke-dashoffset={LENGTH * (1 - shown / RELATIONSHIP_MAX)}
    />
  </svg>
  <span>{shown}</span>
</div>

<style>
  .knob {
    position: relative;
    width: 3.6rem;
    height: 3.6rem;
    display: grid;
    place-items: center;
    cursor: ns-resize;
    touch-action: none;
    user-select: none;
    border-radius: 50%;
  }
  .knob:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  svg {
    position: absolute;
    inset: 0;
    transform: rotate(-90deg);
  }
  circle {
    fill: none;
    stroke-width: 5;
  }
  .track {
    stroke: var(--panel-2);
  }
  .fill {
    stroke: var(--accent);
    stroke-linecap: round;
    transition: stroke-dashoffset var(--quick);
  }
  span {
    position: relative;
    font-size: 1.25rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
</style>
