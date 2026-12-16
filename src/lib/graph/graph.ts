import { noteTitle } from "../fs/path";
import { linkTargets } from "../vault/links";

/** A dot in the graph: a note, or a [[link]] to a note that does not exist yet. */
export interface GraphNode {
  id: string;
  label: string;
  /** Vault path; missing for links to notes that do not exist yet. */
  path?: string;
  /** Top-level folder ("" for notes at the top), which picks the colour. */
  group: string;
  degree: number;
}

export interface GraphLink {
  source: string;
  target: string;
}

export interface Graph {
  nodes: GraphNode[];
  links: GraphLink[];
}

export interface GraphOptions {
  /** Show [[links]] to notes that do not exist yet. */
  missing: boolean;
  /** Show notes that link nowhere and that nothing links to. */
  orphans: boolean;
  /** Only the notes within `depth` links of this note (a local graph). */
  focus?: { path: string; depth: number } | null;
}

interface NoteLike {
  path: string;
  content: string;
}

const MISSING = "missing:";

/** Builds the graph of notes and the links between them. */
export function buildGraph(
  notes: NoteLike[],
  resolve: (target: string) => string | null,
  options: GraphOptions,
): Graph {
  const nodes = new Map<string, GraphNode>();
  for (const note of notes) nodes.set(note.path, noteNode(note.path));

  const seen = new Set<string>();
  const links: GraphLink[] = [];
  for (const note of notes) {
    for (const target of linkTargets(note.content)) {
      const found = resolve(target);
      let id = found;
      if (!id) {
        if (!options.missing) continue;
        id = MISSING + target.toLowerCase();
        if (!nodes.has(id)) nodes.set(id, { id, label: target, group: "", degree: 0 });
      }
      if (id === note.path) continue;
      const key = [note.path, id].sort().join("\n");
      if (seen.has(key)) continue; // a link both ways is still one line
      seen.add(key);
      links.push({ source: note.path, target: id });
    }
  }
  for (const link of links) {
    nodes.get(link.source)!.degree++;
    nodes.get(link.target)!.degree++;
  }

  let graph: Graph = { nodes: [...nodes.values()], links };
  if (options.focus) graph = neighbourhood(graph, options.focus.path, options.focus.depth);
  else if (!options.orphans) graph = { ...graph, nodes: graph.nodes.filter((n) => n.degree > 0) };
  return graph;
}

function noteNode(path: string): GraphNode {
  const slash = path.indexOf("/");
  return {
    id: path,
    label: noteTitle(path),
    path,
    group: slash === -1 ? "" : path.slice(0, slash),
    degree: 0,
  };
}

/** The part of the graph within `depth` links of one note. */
export function neighbourhood(graph: Graph, center: string, depth: number): Graph {
  const near = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    if (!near.has(a)) near.set(a, new Set());
    near.get(a)!.add(b);
  };
  for (const { source, target } of graph.links) (add(source, target), add(target, source));
  const keep = new Set([center]);
  let ring = [center];
  for (let d = 0; d < depth; d++) {
    const next: string[] = [];
    for (const id of ring) {
      for (const other of near.get(id) ?? []) {
        if (!keep.has(other)) (keep.add(other), next.push(other));
      }
    }
    ring = next;
  }
  return {
    nodes: graph.nodes.filter((n) => keep.has(n.id)),
    links: graph.links.filter((l) => keep.has(l.source) && keep.has(l.target)),
  };
}

/** Ids of a node and the nodes it links with, for highlighting on hover. */
export function neighboursOf(graph: Graph, id: string): Set<string> {
  const out = new Set([id]);
  for (const { source, target } of graph.links) {
    if (source === id) out.add(target);
    if (target === id) out.add(source);
  }
  return out;
}
