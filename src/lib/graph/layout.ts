/**
 * A small force layout, in the spirit of d3-force: nodes push each other apart,
 * links pull like springs, and a gentle pull to the middle keeps loose notes near.
 * Repulsion uses a Barnes–Hut quadtree, so a few thousand notes stay smooth.
 */

export interface Point {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Held in place while you drag it. */
  fixed?: boolean;
}

export interface Layout {
  points: Point[];
  byId: Map<string, Point>;
  links: { source: Point; target: Point }[];
  /** "Heat": forces are scaled by it, and it cools down until the layout rests. */
  alpha: number;
}

const LINK_DISTANCE = 70;
const LINK_STRENGTH = 0.25;
const CHARGE = -260;
const CENTER = 0.035;
const FRICTION = 0.6;
const THETA = 0.81; // Barnes–Hut accuracy: squared, as in d3
const COOLING = 0.0228; // ~300 steps from hot to rest
export const RESTING = 0.002;

/**
 * Starts a layout, keeping the positions of points that were already placed. New ones start
 * beside a placed point they link with, so they grow out of it.
 */
export function createLayout(
  ids: string[],
  links: { source: string; target: string }[],
  previous?: Layout,
): Layout {
  const beside = new Map<string, string>();
  if (previous)
    for (const { source, target } of links) {
      if (previous.byId.has(source)) beside.set(target, source);
      if (previous.byId.has(target)) beside.set(source, target);
    }
  const points = ids.map((id, i) => {
    const old = previous?.byId.get(id);
    if (old) return { ...old, fixed: false };
    const near = previous?.byId.get(beside.get(id) ?? "");
    if (near) {
      const turn = i * 2.4;
      const [x, y] = [near.x + 24 * Math.cos(turn), near.y + 24 * Math.sin(turn)];
      return { id, x, y, vx: 0, vy: 0 };
    }
    // Phyllotaxis spiral: even, repeatable starting spots without randomness.
    const radius = 12 * Math.sqrt(i + 0.5);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    return { id, x: radius * Math.cos(angle), y: radius * Math.sin(angle), vx: 0, vy: 0 };
  });
  const byId = new Map(points.map((p) => [p.id, p]));
  const joined = links.flatMap((l) => {
    const source = byId.get(l.source);
    const target = byId.get(l.target);
    return source && target ? [{ source, target }] : [];
  });
  return { points, byId, links: joined, alpha: 1 };
}

/** Moves the layout one step on. Returns false once it has come to rest. */
export function step(layout: Layout): boolean {
  if (layout.alpha < RESTING) return false;
  const { alpha } = layout;
  applyLinks(layout, alpha);
  applyCharge(layout.points, alpha);
  for (const p of layout.points) {
    if (p.fixed) {
      p.vx = p.vy = 0;
      continue;
    }
    p.vx -= p.x * CENTER * alpha;
    p.vy -= p.y * CENTER * alpha;
    p.vx *= FRICTION;
    p.vy *= FRICTION;
    p.x += p.vx;
    p.y += p.vy;
  }
  layout.alpha *= 1 - COOLING;
  return true;
}

/** Warms the layout up again, e.g. when a node is dragged. */
export function reheat(layout: Layout, to = 0.3) {
  layout.alpha = Math.max(layout.alpha, to);
}

function applyLinks(layout: Layout, alpha: number) {
  const degree = new Map<Point, number>();
  for (const { source, target } of layout.links) {
    degree.set(source, (degree.get(source) ?? 0) + 1);
    degree.set(target, (degree.get(target) ?? 0) + 1);
  }
  for (const { source, target } of layout.links) {
    const dx = target.x + target.vx - source.x - source.vx || 0.01;
    const dy = target.y + target.vy - source.y - source.vy || 0.01;
    const length = Math.hypot(dx, dy);
    const pull = ((length - LINK_DISTANCE) / length) * alpha * LINK_STRENGTH;
    // Busy notes move less, so hubs stay put and their leaves arrange around them.
    const sDeg = degree.get(source)!;
    const tDeg = degree.get(target)!;
    const bias = sDeg / (sDeg + tDeg);
    target.vx -= dx * pull * bias;
    target.vy -= dy * pull * bias;
    source.vx += dx * pull * (1 - bias);
    source.vy += dy * pull * (1 - bias);
  }
}

interface Cell {
  x0: number;
  y0: number;
  size: number;
  /** Total charge and its centre. */
  mass: number;
  cx: number;
  cy: number;
  point?: Point;
  children?: (Cell | undefined)[];
}

function applyCharge(points: Point[], alpha: number) {
  if (points.length < 2) return;
  const root = buildTree(points);
  for (const p of points) {
    if (!p.fixed) push(root, p, alpha);
  }
}

function buildTree(points: Point[]): Cell {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const size = Math.max(maxX - minX, maxY - minY, 1) + 1;
  const root: Cell = { x0: minX, y0: minY, size, mass: 0, cx: 0, cy: 0 };
  for (const p of points) insert(root, p, 0);
  return root;
}

function insert(cell: Cell, p: Point, depth: number) {
  cell.cx = (cell.cx * cell.mass + p.x) / (cell.mass + 1);
  cell.cy = (cell.cy * cell.mass + p.y) / (cell.mass + 1);
  cell.mass++;
  if (cell.mass === 1) {
    cell.point = p;
    return;
  }
  // Points on the very same spot would split forever; stop at a sane depth.
  if (depth > 24) return;
  if (!cell.children) {
    cell.children = [undefined, undefined, undefined, undefined];
    const old = cell.point;
    cell.point = undefined;
    if (old) placeChild(cell, old, depth);
  }
  placeChild(cell, p, depth);
}

function placeChild(cell: Cell, p: Point, depth: number) {
  const half = cell.size / 2;
  const right = p.x >= cell.x0 + half ? 1 : 0;
  const below = p.y >= cell.y0 + half ? 1 : 0;
  const index = right + below * 2;
  let child = cell.children![index];
  if (!child) {
    child = {
      x0: cell.x0 + right * half,
      y0: cell.y0 + below * half,
      size: half,
      mass: 0,
      cx: 0,
      cy: 0,
    };
    cell.children![index] = child;
  }
  insert(child, p, depth + 1);
}

function push(cell: Cell, p: Point, alpha: number) {
  if (cell.point === p && cell.mass === 1) return;
  let dx = cell.cx - p.x;
  let dy = cell.cy - p.y;
  let d2 = dx * dx + dy * dy;
  const far = (cell.size * cell.size) / THETA < d2;
  if (far || !cell.children) {
    if (d2 === 0) {
      // Same spot: nudge apart in a repeatable direction.
      dx = (p.id.length % 7) - 3 || 1;
      dy = (p.id.length % 5) - 2 || 1;
      d2 = dx * dx + dy * dy;
    }
    d2 = Math.max(d2, 25); // no huge kicks between very close nodes
    const mass = cell.point === p ? cell.mass - 1 : cell.mass;
    const force = (CHARGE * alpha * mass) / d2;
    p.vx += dx * force;
    p.vy += dy * force;
    return;
  }
  for (const child of cell.children) if (child) push(child, p, alpha);
}

/** Runs the layout until it rests (or for at most `max` steps). Handy for tests and previews. */
export function settle(layout: Layout, max = 600) {
  for (let i = 0; i < max && step(layout); i++);
}
