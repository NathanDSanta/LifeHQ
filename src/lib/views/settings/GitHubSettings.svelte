<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { app } from "../../app/state.svelte";
  import { openExternal } from "../../app/external";
  import { isTauri } from "../../fs/tauriStore";
  import { notify } from "../../ui/notify.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import { gh, type DeviceCode } from "../../github/api";
  import { github } from "../../github/githubStore.svelte";
  import type { GitHubSettings } from "../../github/settings";
  import { TRIGGERS, type TaskState, type Trigger } from "../../projects/states";
  import { describeRepo } from "../../repos/repos";
  import { repoMenu } from "../../repos/repoMenu";
  import { localRepos } from "../../repos/repoStore.svelte";
  import { contextMenu } from "../../ui/menu.svelte";
  import Row from "./Row.svelte";

  const GUIDE = "https://github.com/NathanDSanta/LifeHQ/wiki/GitHub#make-your-github-app";

  const s = $derived(app.settings.github);
  const status = $derived(github.status);
  let code = $state<DeviceCode | null>(null);
  let cancelled = false;

  onMount(() => void github.refreshStatus());
  onDestroy(() => (cancelled = true));

  function update(change: Partial<GitHubSettings>) {
    app.updateSettings({ github: { ...s, ...change } });
  }

  function updateState(index: number, change: Partial<TaskState>) {
    update({ states: s.states.map((state, i) => (i === index ? { ...state, ...change } : state)) });
  }

  function toggleTrigger(index: number, trigger: Trigger, on: boolean) {
    const when = s.states[index].when;
    update({
      // A trigger moves tasks to one state only.
      states: s.states.map((state, i) => ({
        ...state,
        when:
          i === index
            ? on
              ? [...when, trigger]
              : when.filter((t) => t !== trigger)
            : on
              ? state.when.filter((t) => t !== trigger)
              : state.when,
      })),
    });
  }

  function moveState(index: number, by: number) {
    const list = [...s.states];
    const [item] = list.splice(index, 1);
    list.splice(index + by, 0, item);
    update({ states: list });
  }

  function addState() {
    const free =
      ["r", "b", "t", "w", "q"].find((m) => !s.states.some((st) => st.mark === m)) ?? "?";
    const list = [...s.states];
    list.splice(list.length - 1, 0, { mark: free, label: "New state", when: [] });
    update({ states: list });
  }

  async function signIn() {
    if (!s.clientId) return notify.show("Add your GitHub App's client ID first", "warn");
    try {
      code = await gh.signInStart(s.clientId);
      cancelled = false;
      openExternal(code.verification_uri);
      let interval = code.interval;
      const deadline = Date.now() + code.expires_in * 1000;
      while (!cancelled && code && Date.now() < deadline) {
        await new Promise((done) => setTimeout(done, interval * 1000));
        if (cancelled || !code) return;
        const poll = await gh.signInPoll(code.device_code, interval);
        interval = poll.interval;
        if (poll.done) {
          code = null;
          await github.refreshStatus();
          notify.show(`Signed in to GitHub as ${github.status?.login}`, "info");
          void github.sync();
          return;
        }
      }
      if (code) notify.show("The code expired: sign in again", "warn");
      code = null;
    } catch (error) {
      code = null;
      notify.show(String(error), "error");
    }
  }

  async function signOut() {
    github.status = await gh.signOut();
    notify.show(
      "Signed out. To remove LifeHQ's access completely, revoke it in GitHub's settings.",
    );
  }

  function copy(text: string) {
    void navigator.clipboard.writeText(text).then(() => notify.show("Copied", "info"));
  }
</script>

<h3>Local copies</h3>
<p class="note">
  LifeHQ fetches every 15 minutes and moves a branch forward when that loses nothing. A copy with
  changes or commits of your own is left alone, and you're told.
</p>
<Row label="Folder with your repositories" hint={localRepos.folder ?? "Not chosen yet"}>
  {#if localRepos.folder}
    <button class="ghost" onclick={() => localRepos.setFolder(null)}>Stop</button>
    <button disabled={localRepos.busy} onclick={() => localRepos.update()}>
      {localRepos.busy ? "Updating" : "Update now"}
    </button>
  {/if}
  <button onclick={() => localRepos.chooseFolder()}>
    {localRepos.folder ? "Change…" : "Choose…"}
  </button>
</Row>
{#each localRepos.list as repo (repo.path)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="repo" oncontextmenu={(e) => contextMenu.show(e, repoMenu(repo))}>
    <label title="Update it by itself">
      <input
        type="checkbox"
        checked={!localRepos.alone.includes(repo.path)}
        onchange={(e) => localRepos.leaveAlone(repo, !e.currentTarget.checked)}
      />
      {repo.repo ?? repo.name}
    </label>
    <span class="muted small" title={repo.path}>
      {[repo.branch, describeRepo(repo).long].filter(Boolean).join(" · ")}
    </span>
  </div>
{/each}

<h3>Your GitHub App</h3>
<p class="note">
  LifeHQ signs in as a GitHub App that you make once (about 5 minutes), installed only on the
  repositories you choose. It changes something there only when you press a button for it.
  <button class="link" onclick={() => openExternal(GUIDE)}>How to make it</button>
</p>
<Row label="Client ID" hint="On the app's page, under About: “Iv23li…”. Not a secret.">
  <input
    type="text"
    value={s.clientId}
    spellcheck="false"
    placeholder="Iv23li…"
    onchange={(e) => update({ clientId: (e.currentTarget as HTMLInputElement).value })}
  />
</Row>
<Row label="App name in its address" hint="github.com/apps/<this>, for the install button.">
  <input
    type="text"
    value={s.appSlug}
    spellcheck="false"
    placeholder="my-lifehq"
    onchange={(e) => update({ appSlug: (e.currentTarget as HTMLInputElement).value })}
  />
</Row>
<Row label="Repositories" hint="Choose which ones LifeHQ may use; change it any time.">
  <button
    disabled={!s.appSlug}
    onclick={() => openExternal(`https://github.com/apps/${s.appSlug}/installations/new`)}
  >
    <LucideIcon name="git-branch" size={14} /> Install on repositories
  </button>
</Row>

<h3>Sign in</h3>
{#if !isTauri()}
  <p class="note">The browser preview pretends to be signed in, with a made-up repository.</p>
{:else if code}
  <div class="code">
    <p>Type this code on the page that just opened:</p>
    <button class="big" title="Copy" onclick={() => copy(code!.user_code)}>{code.user_code}</button>
    <div class="buttons">
      <button onclick={() => openExternal(code!.verification_uri)}>
        Open github.com/login/device
      </button>
      <button class="ghost" onclick={() => ((cancelled = true), (code = null))}>Cancel</button>
    </div>
    <p class="note">Waiting for GitHub…</p>
  </div>
{:else if !status?.signedIn}
  <Row
    label="Sign in with GitHub"
    hint="Shows a code to type on GitHub; no password or token here."
  >
    <button class="primary" disabled={!s.clientId} onclick={signIn}>Sign in</button>
  </Row>
{/if}
{#if status?.signedIn}
  <Row label="Signed in" hint={`As @${status.login}. The sign-in stays on this computer.`}>
    {#if isTauri()}<button onclick={signOut}>Sign out</button>{/if}
  </Row>
  {#if isTauri()}
    <Row
      label="This computer moves tasks"
      hint={github.mover && github.mover.id !== status.computer
        ? `${github.mover.name} does now; turning it on here takes over.`
        : "One computer does it, so two that sync don't both."}
    >
      <input
        type="checkbox"
        class="switch"
        checked={status.moves}
        onchange={(e) => github.setMoves((e.currentTarget as HTMLInputElement).checked)}
      />
    </Row>
  {/if}
  <Row
    label="Read GitHub now"
    hint={github.error ||
      (github.cache.synced
        ? `Last read ${new Date(github.cache.synced).toLocaleString()}. It reads every 5 minutes.`
        : "It reads every 5 minutes.")}
  >
    <button disabled={github.busy} onclick={() => github.sync()}>
      {github.busy ? "Reading…" : "Read now"}
    </button>
  </Row>
{/if}

<h3>Notes</h3>
<Row
  label="Repository notes"
  hint="A note for each repository, with its main details kept up to date."
>
  <input
    type="text"
    value={s.folder}
    onchange={(e) => update({ folder: (e.currentTarget as HTMLInputElement).value })}
  />
</Row>

<h3>Task states</h3>
<p class="note">
  The states a project task goes through, in order, and what on GitHub moves it there. The character
  is what sits in the task's box: <code>- [/] Map view LIF-7</code>. Tasks only move forward on
  their own (a closed pull request may move one back), and never twice for the same thing, so you
  can always move one back yourself.
</p>
{#each s.states as state, i (state.mark + i)}
  <div class="state">
    <div class="state-row">
      <input
        class="mark"
        value={state.mark === " " ? "␣" : state.mark}
        maxlength="1"
        disabled={state.mark === " " || state.mark === "x"}
        title="The character in the box"
        onchange={(e) =>
          updateState(i, { mark: (e.currentTarget as HTMLInputElement).value || state.mark })}
      />
      <input
        class="label"
        value={state.label}
        onchange={(e) => updateState(i, { label: (e.currentTarget as HTMLInputElement).value })}
      />
      <button
        class="ghost icon"
        title="Earlier"
        disabled={i === 0}
        onclick={() => moveState(i, -1)}
      >
        <LucideIcon name="arrow-up" size={13} />
      </button>
      <button
        class="ghost icon"
        title="Later"
        disabled={i === s.states.length - 1}
        onclick={() => moveState(i, 1)}
      >
        <LucideIcon name="arrow-down" size={13} />
      </button>
      <button
        class="ghost icon"
        title="Remove"
        disabled={state.mark === " " || state.mark === "x"}
        onclick={() => update({ states: s.states.filter((_, j) => j !== i) })}
      >
        <LucideIcon name="trash-2" size={13} />
      </button>
    </div>
    <div class="triggers">
      {#each TRIGGERS as trigger (trigger.id)}
        <label>
          <input
            type="checkbox"
            checked={state.when.includes(trigger.id)}
            onchange={(e) =>
              toggleTrigger(i, trigger.id, (e.currentTarget as HTMLInputElement).checked)}
          />
          {trigger.label}
        </label>
      {/each}
    </div>
  </div>
{/each}
<button class="add" onclick={addState}><LucideIcon name="kanban" size={14} /> Add a state</button>

<style>
  h3 {
    margin: 32px 0 4px;
    color: var(--text);
    font-size: 15px;
  }
  h3:first-child {
    margin-top: 0;
  }
  .note {
    margin: 4px 0 8px;
    font-size: 14px;
    color: var(--muted);
    line-height: 1.45;
  }
  .code {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 14px 16px;
    margin: 6px 0;
    background: var(--deep);
    border-radius: var(--radius-sm);
  }
  .code p {
    margin: 0;
  }
  .big {
    font: 500 28px var(--mono, monospace);
    padding: 4px 14px;
  }
  .buttons {
    display: flex;
    gap: 6px;
  }
  .repo {
    display: flex;
    justify-content: space-between;
    gap: 24px;
    padding: 6px 0;
  }
  .repo label {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
  }
  .repo span {
    text-align: right;
  }
  .state {
    padding: 10px 12px;
    margin: 8px 0;
    background: var(--deep);
    border-radius: var(--radius-sm);
  }
  .state-row {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .mark {
    width: 40px;
    text-align: center;
    font-family: var(--mono, monospace);
  }
  .label {
    flex: 1;
    font-weight: 500;
  }
  .icon {
    padding: 4px;
  }
  .triggers {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    margin-top: 8px;
    font-size: 13px;
  }
  .triggers label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .add {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
  }
</style>
