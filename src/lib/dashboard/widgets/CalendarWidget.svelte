<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { dailyPath, isoDate } from "../../vault/daily";

  const today = new Date();
  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7; // weeks start on Monday
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const cells = [
    ...Array(offset).fill(null),
    ...Array.from(
      { length: days },
      (_, i) => new Date(today.getFullYear(), today.getMonth(), i + 1),
    ),
  ];

  const written = $derived(new Set(noteIndex.notes.map((n) => n.path)));
</script>

<div class="cal">
  <div class="month">{today.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</div>
  <div class="grid">
    {#each ["M", "T", "W", "T", "F", "S", "S"] as d}<span class="muted head">{d}</span>{/each}
    {#each cells as day}
      {#if day}
        <button
          class="ghost day"
          class:today={isoDate(day) === isoDate(today)}
          class:has={written.has(dailyPath(day))}
          onclick={() => app.open(dailyPath(day))}
        >
          {day.getDate()}
        </button>
      {:else}<span></span>{/if}
    {/each}
  </div>
</div>

<style>
  .cal {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .month {
    font-weight: 600;
    margin-bottom: 0.3rem;
  }
  .grid {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 2px;
    text-align: center;
  }
  .head {
    font-size: 0.75rem;
  }
  .day {
    padding: 0;
    position: relative;
    font-size: 0.85rem;
  }
  .day.today {
    background: var(--accent);
    color: #fff;
  }
  .day.has::after {
    content: "";
    position: absolute;
    bottom: 2px;
    left: 50%;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: var(--warm);
  }
</style>
