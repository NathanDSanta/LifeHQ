<script lang="ts">
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { planner } from "../planner/plannerStore.svelte";
  import Digits from "../ui/Digits.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import Popover from "../ui/Popover.svelte";
  import { clockTime, isoDate } from "../vault/daily";
  import { formatDuration } from "../vault/duration";
  import { clock, phase, RHYTHMS } from "./timer";
  import { studyTimer } from "./timer.svelte";

  /** The timer: what it's for, how it's going, and today's time. */
  const anchor =
    document.querySelector("[data-timer]") ?? new DOMRect(16, window.innerHeight - 16, 0, 0);
  const run = $derived(studyTimer.running);
  const at = $derived(run && phase(run, studyTimer.now));
  let title = $state("");

  /** What's left of today's plan, once per thing. */
  const today = $derived(
    (planner.plan?.blocks ?? [])
      .filter((b) => b.item && b.kind !== "trip" && Date.parse(b.end) > studyTimer.now)
      .filter((b) => isoDate(new Date(b.start)) === isoDate(new Date(studyTimer.now)))
      .filter((b, i, all) => all.findIndex((x) => x.item === b.item) === i)
      .slice(0, 5),
  );
  const done = $derived.by(() => {
    const day = isoDate(new Date(studyTimer.now));
    const totals = new Map<string, number>();
    for (const s of studyTimer.sessions)
      if (isoDate(new Date(s.start)) === day)
        totals.set(s.title, (totals.get(s.title) ?? 0) + s.minutes);
    return [...totals].sort((a, b) => b[1] - a[1]);
  });

  function close() {
    ui.timer = false;
  }
</script>

<Popover {anchor} side="above" width={320} label="Timer" onclose={close}>
  {#if run && at}
    <p class="what">
      {#if run.path}
        <button class="link" onclick={() => (close(), app.open(run.path!, run.line))}>
          {run.title}
        </button>
      {:else}{run.title}{/if}
    </p>
    <p class="big" class:still={run.since === null}><Digits value={clock(at.worked)} /></p>
    <p class="muted small">
      {#if run.since === null}Paused
      {:else if at.resting}Break, {clock(at.left ?? 0)} left
      {:else if at.left !== null}Break in {clock(at.left)}
      {:else if run.goal}{formatDuration(run.goal)} planned
      {:else}Since {clockTime(new Date(run.started))}{/if}
    </p>
    {#if run.goal}
      <span class="track">
        <span style:transform="scaleX({Math.min(1, at.worked / (run.goal * 60_000))})"></span>
      </span>
    {/if}
    <div class="actions">
      <button class="primary" onclick={() => (close(), void studyTimer.finish())}>Finish</button>
      <button onclick={() => studyTimer.toggle()}>
        {run.since === null ? "Resume" : "Pause"}
      </button>
      <button class="ghost" onclick={() => studyTimer.discard()}>Throw away</button>
    </div>
  {:else}
    <h2>What are you doing?</h2>
    <ul>
      {#each today as block (block.id)}
        <li>
          <button class="ghost" onclick={() => studyTimer.begin(studyTimer.subjectOf(block))}>
            <LucideIcon name="play" size={14} />
            <span class="title">{block.title}</span>
            <span class="muted">{clockTime(new Date(block.start))}</span>
          </button>
        </li>
      {/each}
    </ul>
    <form
      onsubmit={(e) => {
        e.preventDefault();
        void studyTimer.begin({ title: title.trim() || "Studying" });
        title = "";
      }}
    >
      <input bind:value={title} placeholder="Something else" aria-label="Something else" />
      <button class="icon" title="Start" aria-label="Start">
        <LucideIcon name="play" size={14} />
      </button>
    </form>
    <div class="rhythm" role="radiogroup" aria-label="Breaks">
      {#each RHYTHMS as r (r.id)}
        <button
          class="ghost"
          role="radio"
          aria-checked={studyTimer.rhythm === r.id}
          title={r.work ? `${r.work} minutes of work, ${r.rest} of rest` : "Straight through"}
          onclick={() => studyTimer.setRhythm(r.id)}
        >
          {r.label}
        </button>
      {/each}
    </div>
  {/if}
  {#if done.length}
    <h3>Today, {formatDuration(done.reduce((sum, [, m]) => sum + m, 0))}</h3>
    <ul class="done">
      {#each done as [name, minutes] (name)}
        <li><span>{name}</span><span class="muted">{formatDuration(minutes)}</span></li>
      {/each}
    </ul>
  {/if}
</Popover>

<style>
  .what .link {
    max-width: 100%;
    color: var(--text);
    text-align: left;
  }
  .big {
    font: 400 40px/48px var(--title);
    transition: color var(--quick);
  }
  .still {
    color: var(--muted);
  }
  .track {
    margin-top: 12px;
  }
  .actions {
    margin-top: 16px;
  }
  ul {
    margin: 8px -8px;
    padding: 0;
    list-style: none;
  }
  ul button {
    width: 100%;
    padding: 0 8px;
    justify-content: flex-start;
  }
  .title {
    flex: 1;
    min-width: 0;
    text-align: left;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  form {
    display: flex;
    gap: 8px;
  }
  form input {
    flex: 1;
    min-width: 0;
  }
  .rhythm {
    display: flex;
    gap: 4px;
    margin: 12px -8px 0;
  }
  .rhythm button {
    padding: 0 8px;
    font-size: 13px;
    color: var(--muted);
  }
  .rhythm [aria-checked="true"] {
    background: var(--panel-2);
    color: var(--text);
  }
  h3 {
    margin-top: 20px;
  }
  .done {
    margin: 4px 0 0;
  }
  .done li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 13px;
    line-height: 24px;
  }
  .done li span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
