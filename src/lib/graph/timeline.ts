import { parseNote } from "../vault/frontmatter";
import { diaryDay } from "../vault/tasks";
import type { Graph } from "./graph";

/** One dot of the graph and when it was made, in milliseconds. */
export interface Moment {
  id: string;
  at: number;
}

/**
 * The order the graph's dots came to be in. A diary note is as old as its day, others as
 * their "created" property or their file; `files` holds what the disk knows. Links to notes
 * that don't exist, and notes nothing is known of, come with the first note they link with.
 */
export function timeline(
  graph: Graph,
  notes: { path: string; content: string }[],
  files: Record<string, number>,
): Moment[] {
  const known = new Map<string, number>();
  for (const { path, content } of notes) {
    const day = diaryDay(path);
    const at = Math.min(
      ...[
        files[path],
        day ? Date.parse(`${day}T12:00`) : NaN,
        Date.parse(parseNote(content).fields.created ?? ""),
      ].filter(Number.isFinite),
    );
    if (at !== Infinity) known.set(path, at);
  }
  const first = new Map<string, number>();
  for (const { source, target } of graph.links)
    for (const [id, other] of [
      [source, target],
      [target, source],
    ])
      first.set(id, Math.min(first.get(id) ?? Infinity, known.get(other) ?? Infinity));
  const start = Math.min(...known.values());
  const fallback = Number.isFinite(start) ? start : Date.now();
  const at = (id: string) => {
    const linked = first.get(id) ?? Infinity;
    return known.get(id) ?? (linked === Infinity ? fallback : linked);
  };
  // A stable sort: what came at the same moment stays in the graph's own order.
  return graph.nodes.map(({ id }) => ({ id, at: at(id) })).sort((a, b) => a.at - b.at);
}

/** The graph as it was once these dots existed. */
export function graphOf(graph: Graph, ids: Set<string>): Graph {
  const links = graph.links.filter((l) => ids.has(l.source) && ids.has(l.target));
  const degree = new Map<string, number>();
  for (const { source, target } of links) {
    degree.set(source, (degree.get(source) ?? 0) + 1);
    degree.set(target, (degree.get(target) ?? 0) + 1);
  }
  const nodes = graph.nodes
    .filter((n) => ids.has(n.id))
    .map((n) => ({ ...n, degree: degree.get(n.id) ?? 0 }));
  return { nodes, links };
}

/** How long the whole story takes: a moment per note, but never too quick or too long. */
export function playTime(count: number): number {
  return Math.min(Math.max(count * 250, 5_000), 24_000);
}
