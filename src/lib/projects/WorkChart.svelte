<script lang="ts">
  import { formatDuration } from "../vault/duration";
  import type { DayWork } from "./stats";

  /** Commits up, time down, a pair of bars a day. A half with nothing in it isn't drawn. */
  let { days }: { days: DayWork[] } = $props();

  const commits = $derived(days.reduce((sum, d) => sum + d.commits, 0));
  const minutes = $derived(days.reduce((sum, d) => sum + d.minutes, 0));
  const most = $derived({
    commits: Math.max(1, ...days.map((d) => d.commits)),
    minutes: Math.max(1, ...days.map((d) => d.minutes)),
  });
  const said = (d: { commits: number; minutes: number }) =>
    [
      d.commits && `${d.commits} ${d.commits === 1 ? "commit" : "commits"}`,
      d.minutes && formatDuration(d.minutes),
    ]
      .filter(Boolean)
      .join(", ");
  const name = (day: Date) => day.toLocaleDateString(undefined, { day: "numeric", month: "short" });
</script>

<figure aria-label="Last {days.length / 7} weeks: {said({ commits, minutes }) || 'nothing'}">
  <figcaption>
    <h3>Last {days.length / 7} weeks</h3>
    {#if commits}<span class="commits">{commits} {commits === 1 ? "commit" : "commits"}</span>{/if}
    {#if minutes}<span class="time">{formatDuration(minutes)} timed</span>{/if}
  </figcaption>
  <div class="days">
    {#each days as d (d.day.getTime())}
      <div class="day" title="{name(d.day)}: {said(d) || 'nothing'}">
        {#if commits}
          <span class="half up">
            <i class:none={!d.commits} style:height="{(d.commits / most.commits) * 100}%"></i>
          </span>
        {/if}
        {#if minutes}
          <span class="half down">
            <i class:none={!d.minutes} style:height="{(d.minutes / most.minutes) * 100}%"></i>
          </span>
        {/if}
      </div>
    {/each}
  </div>
  <div class="scale" aria-hidden="true">
    {#each days as d, i (d.day.getTime())}
      <span>{i === days.length - 1 ? "Today" : i % 7 === 0 ? name(d.day) : ""}</span>
    {/each}
  </div>
</figure>

<style>
  figure {
    display: flex;
    flex-direction: column;
    flex: 1;
    margin: 0;
  }
  figcaption {
    display: flex;
    gap: 16px;
    font-size: 13px;
    line-height: 20px;
  }
  h3 {
    margin-right: auto;
  }
  .commits {
    color: var(--accent);
  }
  .time {
    color: var(--project);
  }
  .days,
  .scale {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
  }
  .days {
    flex: 1;
    min-height: 136px;
    margin-top: 16px;
  }
  .day {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 12%;
    border-radius: 4px;
  }
  .day:hover {
    background: var(--panel-2);
  }
  .half {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .up {
    align-items: flex-end;
  }
  i {
    width: 100%;
    min-height: 4px;
    border-radius: 3px;
  }
  .up i {
    background: var(--accent);
  }
  .down i {
    background: var(--project);
  }
  .day i.none {
    min-height: 2px;
    background: var(--line);
  }
  .scale {
    margin-top: 8px;
    font-size: 12px;
    line-height: 16px;
    color: var(--muted);
  }
  .scale span {
    overflow: visible;
    white-space: nowrap;
  }
  .scale span:last-child {
    display: flex;
    justify-content: flex-end;
  }
</style>
