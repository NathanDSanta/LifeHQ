import { workspace } from "../workspace/workspace.svelte";

export const SECTIONS = [
  { id: "readme", label: "Readme" },
  { id: "changes", label: "Changes" },
  { id: "commits", label: "Commits" },
  { id: "pulls", label: "Pull requests" },
  { id: "issues", label: "Issues" },
  { id: "branches", label: "Branches" },
  { id: "releases", label: "Releases" },
] as const;

export type Section = (typeof SECTIONS)[number]["id"];

/** What the GitHub page shows of a repository; which repository is in its tab. */
class RepoPage {
  section = $state<Section>("readme");
  /** The pull request, issue or commit that is open. */
  item = $state<string | null>(null);
  /** The branch whose commits are listed ("": the main one). */
  branch = $state("");

  /** Goes to a repository, or to one thing in it. */
  open(repo: string, section: Section = "readme", item: string | number | null = null) {
    this.show(section, item);
    workspace.go({ kind: "github", repo });
  }

  show(section: Section, item: string | number | null = null, branch = "") {
    this.section = section;
    this.item = item === null ? null : String(item);
    this.branch = branch;
  }
}

export const repoPage = new RepoPage();
