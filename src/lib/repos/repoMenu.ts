import type { MenuEntry } from "../ui/menu.svelte";
import type { LocalRepo } from "./repos";
import { localRepos } from "./repoStore.svelte";

/** What you can do with a clone on this computer. */
export function repoMenu(repo: LocalRepo): MenuEntry[] {
  const alone = localRepos.alone.includes(repo.path);
  return [
    { label: "Update the local copy", icon: "refresh-cw", run: () => localRepos.update(repo) },
    { label: "Open its folder", icon: "folder-open", run: () => localRepos.reveal(repo) },
    {
      label: "Update it by itself",
      icon: alone ? "square" : "square-check",
      run: () => localRepos.leaveAlone(repo, !alone),
    },
    ...(repo.repo && localRepos.links[repo.repo] === repo.path
      ? [
          {
            label: "Stop matching this folder",
            icon: "unlink",
            run: () => localRepos.link(repo.repo!, null),
          },
        ]
      : []),
  ];
}
