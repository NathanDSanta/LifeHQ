import type { Job } from "../repos/repos";

/** The browser preview's made-up GitHub and clone, so its page can be tried. */
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const sha = (short: string) => short.padEnd(40, "0");
const me = { login: "demo" };

const PATCH = `@@ -12,7 +12,12 @@ export function tides(day: Date) {
   const table = read(day);
-  return table.map((t) => t.height);
+  // Heights without their time are no use on a map.
+  return table.map((t) => ({ at: t.at, height: t.height }));
 }
+
+export function low(day: Date) {
+  return tides(day).filter((t) => t.height < 0.4);
+}
 
 export const COAST = "Costa Brava";`;

const FILES = [
  { filename: "src/tides.ts", status: "modified", additions: 6, deletions: 1, patch: PATCH },
  {
    filename: "src/map/spots.ts",
    status: "added",
    additions: 4,
    deletions: 0,
    patch: `@@ -0,0 +1,4 @@
+export interface Spot {
+  name: string;
+  at: [number, number];
+}`,
  },
  { filename: "docs/map.png", status: "added", additions: 0, deletions: 0 },
];

function commit(id: string, message: string, days: number) {
  return {
    sha: sha(id),
    html_url: "",
    commit: { message, author: { name: "demo", date: ago(days) } },
  };
}

const COMMITS = [
  commit("4be1c07", "feat: tide chart for the week (TID-2) (#29)", 5),
  commit("a90d3e2", "fix: low tide on the day the clocks change", 8),
  commit("77c5f10", "docs: how to read the tables", 11),
  commit("1f0ab34", "chore: release 0.2.0", 12),
];

const pull = (
  number: number,
  title: string,
  ref: string,
  days: number,
  more: Record<string, unknown> = {},
) => ({
  number,
  title,
  state: "open",
  draft: false,
  merged_at: null,
  body: "Closes TID-4.",
  body_html:
    "<p>Shows every saved spot on a map, with its next low tide.</p><ul><li>Pins follow the theme</li><li>Closes TID-4</li></ul>",
  html_url: `https://github.com/demo/tidepool/pull/${number}`,
  created_at: ago(days + 1),
  updated_at: ago(days),
  user: me,
  head: { ref, sha: sha("c1"), repo: { full_name: "demo/tidepool" } },
  base: { ref: "main" },
  mergeable: true,
  mergeable_state: "clean",
  ...more,
});

const PULLS = [
  pull(41, "feat: a map of swimming spots", "tid-4-map", 0.1),
  pull(42, "feat: tide alerts TID-5 TID-6", "alerts", 0.3, { draft: true, body: "" }),
  pull(29, "feat: tide chart for the week (TID-2)", "chart", 5, {
    body: "",
    state: "closed",
    merged_at: ago(5),
  }),
];

const ISSUES = [
  {
    number: 38,
    title: "Wrong height at Cap de Creus",
    state: "open",
    body: "",
    body_html: "<p>The table says 0.6 m, but the harbour gauge read 0.3 m.</p>",
    html_url: "https://github.com/demo/tidepool/issues/38",
    created_at: ago(4),
    updated_at: ago(2),
    user: { login: "ana-draws" },
    comments: 1,
    labels: [{ name: "bug" }],
  },
];

const BRANCHES = [
  { name: "main", commit: { sha: sha("4be1c07") }, protected: true },
  { name: "tid-4-map", commit: { sha: sha("c1") }, protected: false },
  { name: "alerts", commit: { sha: sha("c2") }, protected: false },
  { name: "tid-7-water", commit: { sha: sha("9f3c2a1") }, protected: false },
];

const RELEASES = [
  {
    id: 2,
    tag_name: "v0.2.0",
    name: "Tidepool 0.2",
    body_html:
      "<h3>New</h3><ul><li>A chart of the week's tides</li><li>Spots can be saved</li></ul>",
    html_url: "https://github.com/demo/tidepool/releases/tag/v0.2.0",
    draft: false,
    prerelease: false,
    published_at: ago(12),
    created_at: ago(12),
    assets: [
      { name: "tidepool-0.2.0.zip", size: 1_843_200, download_count: 14, browser_download_url: "" },
    ],
  },
];

export async function demoCall(method: string, path: string, body?: unknown): Promise<unknown> {
  const [where, query = ""] = path.split("?");
  const rest = where.split("/").slice(4);
  const tidepool = where.startsWith("/repos/demo/tidepool/");
  const input = (body ?? {}) as Record<string, string>;
  const [kind, id, part] = rest;
  const first = !/[?&]page=(?!1\b)/.test(`?${query}`);
  if (!tidepool)
    return kind === "branches"
      ? BRANCHES.slice(0, 1)
      : id
        ? {}
        : kind === "commits"
          ? [COMMITS[2]]
          : [];
  const wanted = (item: { state: string }) =>
    query.includes("state=all") || query.includes(`state=${item.state}`);
  const byNumber = <T extends { number: number }>(list: T[]) =>
    list.find((x) => x.number === Number(id))!;

  if (method === "PUT") {
    Object.assign(byNumber(PULLS), { state: "closed", merged_at: ago(0) });
    return { merged: true };
  }
  if (method === "PATCH") {
    const talk = byNumber(kind === "pulls" ? PULLS : (ISSUES as { number: number }[]));
    return Object.assign(talk, { state: input.state });
  }
  if (method === "DELETE") {
    BRANCHES.splice(
      BRANCHES.findIndex((b) => b.name === rest.slice(3).join("/")),
      1,
    );
    return null;
  }
  if (method === "POST") {
    if (kind === "pulls") {
      const made = pull(43, input.title, input.head, 0, { draft: !!input.draft, body: input.body });
      PULLS.unshift(made);
      return made;
    }
    if (kind === "git") {
      const name = input.ref.replace("refs/heads/", "");
      BRANCHES.push({ name, commit: { sha: input.sha }, protected: false });
      return {};
    }
    return { ...ISSUES[0], ...input, number: 44, id: Date.now(), created_at: ago(0), user: me };
  }
  if (!first) return [];
  if (kind === "commits") return id ? { ...COMMITS[0], sha: id, files: FILES } : COMMITS;
  if (kind === "pulls" || kind === "issues") {
    const list = kind === "pulls" ? PULLS : ISSUES;
    if (part === "files") return FILES;
    if (part === "commits") return COMMITS.slice(0, 2);
    if (part === "comments")
      return Number(id) === 38
        ? [
            {
              id: 1,
              body_html: "<p>Seen it too, only in spring.</p>",
              created_at: ago(2),
              user: me,
            },
          ]
        : [];
    return id
      ? byNumber(list as { number: number }[])
      : (list as { state: string }[]).filter(wanted);
  }
  if (kind === "compare")
    return { ahead_by: 2, behind_by: 1, commits: COMMITS.slice(0, 2), files: FILES };
  if (kind === "branches") return BRANCHES;
  if (kind === "releases") return RELEASES;
  return [];
}

/** The made-up pull requests as they are now, for the store that follows them. */
export function demoPulls() {
  return PULLS.map((p) => ({
    number: p.number,
    title: p.title,
    body: p.body,
    state: p.state,
    draft: p.draft,
    merged_at: (p.merged_at as string | null) ?? "",
    closed_at: (p.merged_at as string | null) ?? "",
    updated_at: p.updated_at,
    created_at: p.created_at,
    url: p.html_url,
    branch: p.head.ref,
    author: "demo",
  }));
}

export function demoReadme(repo: string): string {
  if (repo !== "demo/tidepool") return "<h1>dotfiles</h1><p>Settings for every computer.</p>";
  return `<h1>Tidepool</h1>
<p>Tide tables and swimming spots for the coast, on a phone with no signal.</p>
<h2>Run it</h2>
<pre>npm install
npm run dev</pre>
<h2>Where the tides come from</h2>
<p>The harbour tables of the <a href="docs/tables.md">Costa Brava</a>, read once a year and kept with the app.</p>
<table><thead><tr><th>Harbour</th><th>Since</th></tr></thead><tbody><tr><td>L'Estartit</td><td>1990</td></tr><tr><td>Palamós</td><td>2011</td></tr></tbody></table>`;
}

let changed = [
  { file: "src/tides.ts", kind: "changed", from: null },
  { file: "src/water.ts", kind: "new", from: null },
  { file: "notes.txt", kind: "deleted", from: null },
];
let unpushed = [
  { sha: sha("9f3c2a1"), message: "wip: water temperature TID-7", date: ago(1), author: "demo" },
];
let current = "tid-7-water";

export const demoClones = () => [
  {
    path: "/home/demo/code/tidepool",
    name: "tidepool",
    repo: "demo/tidepool",
    branch: current,
    behind: 0,
    ahead: unpushed.length,
    dirty: changed.length > 0,
    moved: 0,
    error: null,
  },
];

export async function demoWork(job: Job): Promise<unknown> {
  switch (job.do) {
    case "changes":
      return { files: changed, unpushed };
    case "diff":
      return job.file === "src/water.ts" ? "@@ -0,0 +1,1 @@\n+export const WARM = 21;" : PATCH;
    case "show":
      return `diff --git a/src/tides.ts b/src/tides.ts\n--- a/src/tides.ts\n+++ b/src/tides.ts\n${PATCH}`;
    case "commit":
      changed = changed.filter((c) => !job.files.includes(c.file));
      unpushed = [
        { sha: sha("5d1"), message: job.message, date: ago(0), author: "demo" },
        ...unpushed,
      ];
      return "";
    case "discard":
      changed = changed.filter((c) => !job.files.includes(c.file));
      return "";
    case "push":
      unpushed = [];
      return "";
    case "switch":
      current = job.branch;
      return "";
    case "branches":
      return ["tid-7-water", "main"].map((name, i) => ({
        name,
        current: name === current,
        ahead: i ? 0 : unpushed.length,
        behind: 0,
        published: true,
        date: ago(i + 1),
        subject: i ? COMMITS[0].commit.message : "wip: water temperature TID-7",
      }));
    default:
      return "";
  }
}
