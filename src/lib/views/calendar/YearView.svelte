<script lang="ts">
  import { fade } from "svelte/transition";
  import { viewDays } from "../../dashboard/calendar";
  import type { DayItem } from "../../planner/days";
  import { isoDate } from "../../vault/daily";

  /** A year at a glance: busier days are bluer, and days you wrote about have a dot. */
  let {
    year,
    items,
    written,
    now,
    onmonth,
    onweek,
  }: {
    year: number;
    items: Map<string, DayItem[]>;
    written: Set<string>;
    now: Date;
    onmonth: (month: Date) => void;
    onweek: (day: Date) => void;
  } = $props();

  const months = $derived(Array.from({ length: 12 }, (_, m) => new Date(year, m, 1)));

  function about(day: Date): string {
    const count = items.get(isoDate(day))?.length ?? 0;
    const name = day.toLocaleDateString(undefined, { day: "numeric", month: "long" });
    return count ? `${name}, ${count} ${count === 1 ? "thing" : "things"}` : name;
  }
</script>

{#key year}
  <div class="year" in:fade={{ duration: 160 }}>
    {#each months as month (month.getTime())}
      <section>
        <button class="link name" onclick={() => onmonth(month)}>
          {month.toLocaleDateString(undefined, { month: "long" })}
        </button>
        <div class="grid">
          {#each viewDays("month", month) as day (day.getTime())}
            {#if day.getMonth() === month.getMonth()}
              {@const iso = isoDate(day)}
              <button
                class="ghost"
                class:today={day.toDateString() === now.toDateString()}
                class:written={written.has(iso)}
                style:--busy="{Math.min(items.get(iso)?.length ?? 0, 5) * 9}%"
                title={about(day)}
                aria-label={about(day)}
                onclick={() => onweek(day)}
              >
                {day.getDate()}
              </button>
            {:else}<span></span>{/if}
          {/each}
        </div>
      </section>
    {/each}
  </div>
{/key}

<style>
  .year {
    flex: 1;
    min-height: 0;
    overflow: auto;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(224px, 1fr));
    align-content: start;
    gap: 24px 40px;
    padding: 0 8px 24px 0;
  }
  .name {
    margin: 0 0 8px 6px;
    color: var(--text);
    font-weight: 500;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 2px;
  }
  .grid button {
    position: relative;
    height: 28px;
    min-height: 0;
    padding: 0;
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent) var(--busy), transparent);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .grid button:hover {
    box-shadow: inset 0 0 0 1px var(--muted);
  }
  .grid .today {
    color: var(--accent);
    font-weight: 600;
    box-shadow: inset 0 0 0 1.5px var(--accent);
  }
  .written::after {
    content: "";
    position: absolute;
    bottom: 2px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.6;
  }
</style>
