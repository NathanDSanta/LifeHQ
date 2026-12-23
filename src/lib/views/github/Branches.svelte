<script lang="ts">
  import { untrack } from "svelte";
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { openExternal } from "../../app/external";
  import { repoPage } from "../../github/page.svelte";
  import { Pages } from "../../github/pages.svelte";
  import { ago, web } from "../../github/web";
  import { localRepos } from "../../repos/repoStore.svelte";
  import type { LocalBranch, LocalRepo } from "../../repos/repos";
  import { dialog } from "../../ui/dialog.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import { contextMenu, type MenuEntry } from "../../ui/menu.svelte";
  import { notify } from "../../ui/notify.svelte";
  import More from "./More.svelte";

  /** Branches on GitHub and in the clone, as one list. */
  let {
    repo,
    main,
    local,
    onpull,
  }: { repo: string; main: string; local?: LocalRepo; onpull: (head: string) => void } = $props();

  let round = $state(0);
  const list = $derived.by(() => {
    void round;
    return new Pages((page) => web.branches(repo, page), 100);
  });
  let mine = $state<LocalBranch[]>([]);

  const where = $derived(local && `${local.path} ${local.branch}`);
  $effect(() => {
    void round;
    if (!where) return void (mine = []);
    const clone = untrack(() => local!);
    void localRepos.work<LocalBranch[]>(clone, { do: "branches" }).then(
      (found) => (mine = found),
      (error) => notify.show(String(error), "error"),
    );
  });

  const rows = $derived.by(() => {
    const names = new Set([main, ...mine.map((b) => b.name), ...list.items.map((b) => b.name)]);
    return [...names].map((name) => ({
      name,
      here: mine.find((b) => b.name === name),
      there: list.items.find((b) => b.name === name),
    }));
  });

  async function run(work: () => Promise<unknown>, done: string) {
    try {
      await work();
      notify.show(done);
    } catch (error) {
      notify.show(String(error), "error", 6000);
    }
    round++;
  }

  const change = (branch: string, create = false) =>
    run(() => localRepos.work(local!, { do: "switch", branch, create }), `On ${branch} now`);

  async function create() {
    const from = local?.branch ?? main;
    const name = await dialog.prompt({
      title: "New branch",
      body: local ? `On this computer, from ${from}.` : `On GitHub, from ${main}.`,
      placeholder: "fix/low-tide",
      confirm: "Create",
    });
    const branch = name?.trim().replace(/\s+/g, "-");
    if (!branch) return;
    if (local) return change(branch, true);
    const sha = list.items.find((b) => b.name === main)?.commit.sha;
    if (sha) await run(() => web.newBranch(repo, branch, sha), `Created ${branch}`);
  }

  async function remove(name: string, where: "here" | "there") {
    const sure = await dialog.confirm({
      title: `Delete ${name}?`,
      body: where === "here" ? "Only from this computer." : "From GitHub, for everyone.",
      confirm: "Delete",
      danger: true,
    });
    if (!sure) return;
    if (where === "there") return run(() => web.deleteBranch(repo, name), `Deleted ${name}`);
    const drop = (force: boolean) =>
      localRepos.work(local!, { do: "deleteBranch", branch: name, force });
    try {
      await drop(false);
      notify.show(`Deleted ${name}`);
    } catch (error) {
      if (!/not fully merged/.test(String(error))) notify.show(String(error), "error", 6000);
      else if (
        await dialog.confirm({
          title: `${name} has commits that aren't merged`,
          body: "Deleting it here loses them, unless GitHub has them too.",
          confirm: "Delete anyway",
          danger: true,
        })
      )
        await run(() => drop(true), `Deleted ${name}`);
    }
    round++;
  }

  function menu(event: MouseEvent, { name, here, there }: (typeof rows)[number]) {
    const entries: MenuEntry[] = [];
    if (local && !here?.current)
      entries.push({ label: "Switch to it here", icon: "git-branch", run: () => change(name) });
    if (there && name !== main) {
      entries.push({
        label: "Open a pull request…",
        icon: "git-pull-request",
        run: () => onpull(name),
      });
    }
    if (there)
      entries.push({
        label: "Open on GitHub",
        icon: "external-link",
        run: () => openExternal(`https://github.com/${repo}/tree/${name}`),
      });
    entries.push("-");
    if (here && !here.current)
      entries.push({
        label: "Delete from this computer…",
        icon: "trash-2",
        danger: true,
        run: () => remove(name, "here"),
      });
    if (there && name !== main && !there.protected)
      entries.push({
        label: "Delete from GitHub…",
        icon: "trash-2",
        danger: true,
        run: () => remove(name, "there"),
      });
    contextMenu.show(event, entries);
  }

  function standing({ here, there }: (typeof rows)[number]): string {
    if (!local) return "";
    if (!here) return "Only on GitHub";
    if (!there && !list.busy && !list.more) return "Only on this computer";
    const parts = [
      here.ahead && `${here.ahead} to push`,
      here.behind && `${here.behind} to pull`,
    ].filter(Boolean);
    return parts.join(", ");
  }
</script>

<div class="bar">
  <button class="ghost" onclick={create}><LucideIcon name="plus" /> New branch</button>
</div>
<ul class="rows">
  {#each rows as row (row.name)}
    <li animate:flip={{ duration: 200 }} out:fade={{ duration: 120 }}>
      <button
        class="ghost"
        onclick={() => (row.there ? repoPage.show("commits", null, row.name) : change(row.name))}
        oncontextmenu={(e) => menu(e, row)}
      >
        <LucideIcon name="git-branch" />
        <span class="title">{row.name}</span>
        {#if row.here?.current}<span class="current">You're here</span>{/if}
        <span class="muted">{standing(row)}</span>
        {#if row.here}<span class="muted when">{ago(row.here.date)}</span>{/if}
      </button>
    </li>
  {/each}
</ul>
<More {list} none="" />

<style>
  .bar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 8px;
  }
  .current {
    color: var(--accent);
  }
</style>
