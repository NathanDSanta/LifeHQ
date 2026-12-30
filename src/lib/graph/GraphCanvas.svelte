<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "../app/state.svelte";
  import { neighboursOf, type Graph, type GraphNode } from "./graph";
  import { ease } from "../ui/motion";
  import { createLayout, reheat, step, type Layout, type Point } from "./layout";

  let {
    graph,
    colorOf,
    matches = null,
    center = null,
    compact = false,
    growing = false,
    onopen,
    onmenu,
  }: {
    graph: Graph;
    /** Fill colour of a node, as an rgb() string. */
    colorOf: (node: GraphNode) => string;
    /** Nodes matching the search; the rest fade. Null: no search. */
    matches?: Set<string> | null;
    /** The note a local graph is built around, drawn with a ring. */
    center?: string | null;
    /** The dashboard widget: fewer labels, no panning hints. */
    compact?: boolean;
    /** Notes are being added one by one: each new dot pops up and draws its links. */
    growing?: boolean;
    onopen: (node: GraphNode, split: boolean) => void;
    onmenu?: (event: MouseEvent, node: GraphNode) => void;
  } = $props();

  let canvas = $state<HTMLCanvasElement>();
  let width = $state(300);
  let height = $state(200);
  let layout: Layout | null = null;
  let frame = 0;
  /** Zoom and pan: screen = graph * k + offset. */
  let view = { k: 1, x: 0, y: 0 };
  /** Keep the whole graph in view while it settles, until you pan, zoom or drag. */
  let follow = true;
  /** When each new dot showed up, while the graph is growing. */
  let born = new Map<string, number>();
  const BIRTH = 700;
  let hover = $state<GraphNode | null>(null);
  let drag: { point: Point | null; startX: number; startY: number; moved: boolean } | null = null;
  let colors = { text: "#ddd", muted: "#888", line: "#333", accent: "#a497ff", panel: "#18191d" };

  const nodeById = $derived(new Map(graph.nodes.map((n) => [n.id, n])));
  const lit = $derived(hover ? neighboursOf(graph, hover.id) : null);

  // A new graph keeps the spots of notes already shown, so filtering does not shuffle everything.
  $effect(() => {
    const before = layout;
    layout = createLayout(
      graph.nodes.map((n) => n.id),
      graph.links,
      before ?? undefined,
    );
    if (growing) {
      const now = performance.now();
      for (const { id } of layout.points) if (!before?.byId.has(id)) born.set(id, now);
      // Enough to make room for a newcomer, without stirring up all the rest.
      layout.alpha = Math.max(before?.alpha ?? 0, 0.3);
    } else if (before && same(before, layout)) layout.alpha = before.alpha;
    else follow = true;
    wake();
  });

  function same(a: Layout, b: Layout): boolean {
    return (
      a.points.length === b.points.length &&
      a.links.length === b.links.length &&
      b.points.every((p) => a.byId.has(p.id))
    );
  }

  /** How far a new dot has come up, from 0 to 1. */
  function age(id: string): number {
    const since = born.get(id);
    if (since === undefined) return 1;
    const t = (performance.now() - since) / BIRTH;
    if (t < 1) return Math.max(t, 0);
    born.delete(id);
    return 1;
  }

  // Theme or folder colours changed: read the CSS variables again.
  $effect(() => {
    void app.settings.theme;
    void app.settings.folderColors;
    readColors();
    wake();
  });

  $effect(() => {
    void matches;
    void center;
    void hover;
    wake();
  });

  onMount(() => {
    const observer = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width;
      height = entry.contentRect.height;
      wake();
    });
    observer.observe(canvas!.parentElement!);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });

  function readColors() {
    if (!canvas) return;
    const css = getComputedStyle(canvas);
    const v = (name: string) => css.getPropertyValue(name).trim();
    colors = {
      text: v("--text"),
      muted: v("--muted"),
      line: v("--line"),
      accent: v("--accent"),
      panel: v("--panel"),
    };
  }

  /** Draws on the next frame, and keeps moving while the layout is still settling. */
  function wake() {
    if (frame) return;
    frame = requestAnimationFrame(tick);
  }

  function tick() {
    frame = 0;
    if (!layout) return;
    let moving = false;
    // A few steps per frame lets a big graph settle quickly without slowing the screen.
    for (let i = 0; i < 3; i++) moving = step(layout) || moving;
    if (follow) fitNow(growing ? 0.08 : 1);
    draw();
    if (moving || drag?.point || born.size) wake();
  }

  function radius(node: GraphNode): number {
    return (compact ? 2.5 : 3.5) + Math.sqrt(node.degree) * (compact ? 1.2 : 1.8);
  }

  /** Zooms and centres so the whole graph is in view, and keeps it so while it settles. */
  export function fit() {
    follow = true;
    fitNow();
    wake();
  }

  /** `share`: how much of the way to go now, so the camera can drift along instead of jumping. */
  function fitNow(share = 1) {
    if (!layout?.points.length) return;
    const xs = layout.points.map((p) => p.x);
    const ys = layout.points.map((p) => p.y);
    const [minX, maxX, minY, maxY] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    const pad = compact ? 16 : 48;
    // The page's toolbar and legend sit over the top and bottom edges: keep clear of them.
    const [top, bottom] = compact ? [pad, pad] : [72, 56];
    const k = Math.min(
      (width - pad * 2) / Math.max(maxX - minX, 1),
      (height - top - bottom) / Math.max(maxY - minY, 1),
      compact ? 1.4 : 2,
    );
    const middle = top + (height - top - bottom) / 2;
    const x = width / 2 - ((minX + maxX) / 2) * k;
    const y = middle - ((minY + maxY) / 2) * k;
    if (layout.points.length === 1) share = 1;
    view = {
      k: view.k + (k - view.k) * share,
      x: view.x + (x - view.x) * share,
      y: view.y + (y - view.y) * share,
    };
  }

  /** Lays the graph out again from scratch-ish: a good shake. */
  export function relayout() {
    if (!layout) return;
    for (const p of layout.points)
      ((p.vx = (Math.random() - 0.5) * 20), (p.vy = (Math.random() - 0.5) * 20));
    reheat(layout, 1);
    follow = true;
    wake();
  }

  function draw() {
    const ctx = canvas?.getContext("2d");
    if (!ctx || !layout) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas!.width !== Math.round(width * dpr)) canvas!.width = Math.round(width * dpr);
    if (canvas!.height !== Math.round(height * dpr)) canvas!.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.k, view.k);
    drawLinks(ctx);
    drawNodes(ctx);
    ctx.restore();
    drawLabels(ctx);
  }

  /** Faded unless lit by hover; search matches stay bright. */
  function faded(id: string): boolean {
    if (lit) return !lit.has(id);
    if (matches) return !matches.has(id);
    return false;
  }

  function drawLinks(ctx: CanvasRenderingContext2D) {
    ctx.lineWidth = 1 / view.k;
    for (const { source, target } of layout!.links) {
      const on =
        lit &&
        lit.has(source.id) &&
        lit.has(target.id) &&
        (source.id === hover!.id || target.id === hover!.id);
      ctx.strokeStyle = on ? colors.accent : colors.muted;
      ctx.globalAlpha = on ? 0.9 : faded(source.id) || faded(target.id) ? 0.06 : 0.28;
      // A new link is drawn from the older dot to the newer one.
      const [s, t] = [age(source.id), age(target.id)];
      const [from, to] = s < t ? [target, source] : [source, target];
      const drawn = ease(Math.min(s, t));
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(from.x + (to.x - from.x) * drawn, from.y + (to.y - from.y) * drawn);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawNodes(ctx: CanvasRenderingContext2D) {
    for (const p of layout!.points) {
      const node = nodeById.get(p.id);
      if (!node) continue;
      const t = age(p.id);
      const r = radius(node) * ease(t);
      if (t < 1) {
        ctx.globalAlpha = (1 - t) * 0.5;
        ctx.strokeStyle = node.path ? colorOf(node) : colors.muted;
        ctx.lineWidth = 1.5 / view.k;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + (16 * ease(t)) / view.k, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = faded(p.id) ? 0.18 : 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      if (node.path) {
        ctx.fillStyle = colorOf(node);
        ctx.fill();
      } else {
        // A link to a note that does not exist yet: just an outline.
        ctx.strokeStyle = colors.muted;
        ctx.lineWidth = 1.2 / view.k;
        ctx.stroke();
      }
      if (p.id === center || p.id === hover?.id) {
        ctx.strokeStyle = colors.text;
        ctx.lineWidth = 1.5 / view.k;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 3 / view.k, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Labels in screen space so they stay readable at any zoom. */
  function drawLabels(ctx: CanvasRenderingContext2D) {
    const zoomedIn = view.k > (compact ? 1.6 : 0.9);
    ctx.font = `${compact ? 11 : 12}px ${getComputedStyle(canvas!).fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const p of layout!.points) {
      const node = nodeById.get(p.id);
      if (!node) continue;
      const important = lit?.has(p.id) || matches?.has(p.id) || p.id === center;
      const big = node.degree >= (compact ? 6 : 4) && !compact;
      if (!important && !zoomedIn && !big) continue;
      if (!important && faded(p.id)) continue;
      const x = p.x * view.k + view.x;
      const y = (p.y + radius(node)) * view.k + view.y + 3;
      if (x < -80 || x > width + 80 || y < -20 || y > height + 20) continue;
      ctx.globalAlpha = (important || !lit ? 1 : 0.4) * age(p.id);
      ctx.fillStyle = p.id === hover?.id ? colors.text : colors.muted;
      ctx.lineWidth = 3;
      ctx.strokeStyle = colors.panel;
      ctx.strokeText(node.label, x, y);
      ctx.fillText(node.label, x, y);
    }
    ctx.globalAlpha = 1;
  }

  function toGraph(event: MouseEvent) {
    const rect = canvas!.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - view.x) / view.k,
      y: (event.clientY - rect.top - view.y) / view.k,
    };
  }

  /** The node under the pointer, if any (a little forgiving round small dots). */
  function nodeAt(event: MouseEvent): Point | null {
    if (!layout) return null;
    const { x, y } = toGraph(event);
    let best: Point | null = null;
    let bestDist = Infinity;
    for (const p of layout.points) {
      const node = nodeById.get(p.id);
      if (!node) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < radius(node) + 5 / view.k && d < bestDist) ((best = p), (bestDist = d));
    }
    return best;
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    canvas!.setPointerCapture(event.pointerId);
    const point = nodeAt(event);
    drag = { point, startX: event.clientX, startY: event.clientY, moved: false };
    if (point) point.fixed = true;
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag) {
      const point = nodeAt(event);
      hover = point ? (nodeById.get(point.id) ?? null) : null;
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    follow = false;
    if (drag.point) {
      const { x, y } = toGraph(event);
      drag.point.x = x;
      drag.point.y = y;
      reheat(layout!, 0.25);
    } else {
      view = { ...view, x: view.x + event.movementX, y: view.y + event.movementY };
    }
    wake();
  }

  function onPointerUp(event: PointerEvent) {
    const done = drag;
    drag = null;
    if (done?.point) done.point.fixed = false;
    if (done && !done.moved && done.point) {
      const node = nodeById.get(done.point.id);
      if (node) onopen(node, event.ctrlKey || event.metaKey);
    }
  }

  function onWheel(event: WheelEvent) {
    event.preventDefault();
    follow = false;
    const rect = canvas!.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const k = Math.min(Math.max(view.k * Math.exp(-event.deltaY * 0.0015), 0.1), 6);
    view = { k, x: mx - ((mx - view.x) / view.k) * k, y: my - ((my - view.y) / view.k) * k };
    wake();
  }

  function onContextMenu(event: MouseEvent) {
    const point = nodeAt(event);
    const node = point && nodeById.get(point.id);
    if (node && onmenu) onmenu(event, node);
    else event.preventDefault();
  }

  function onAuxClick(event: MouseEvent) {
    const point = event.button === 1 ? nodeAt(event) : null;
    const node = point && nodeById.get(point.id);
    if (node) onopen(node, true);
  }
</script>

<canvas
  bind:this={canvas}
  class:pointer={!!hover}
  style:width="{width}px"
  style:height="{height}px"
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onpointerleave={() => !drag && (hover = null)}
  onwheel={onWheel}
  oncontextmenu={onContextMenu}
  onauxclick={onAuxClick}
  ondblclick={(e) => !nodeAt(e) && fit()}
  aria-label="Graph of your notes"
></canvas>

<style>
  canvas {
    display: block;
    cursor: grab;
    touch-action: none;
  }
  canvas:active {
    cursor: grabbing;
  }
  canvas.pointer {
    cursor: pointer;
  }
</style>
