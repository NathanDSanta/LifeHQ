<script lang="ts">
  /** How far a project's tasks are: a ring of their states, and how many are in each. */
  let {
    states,
    onopen,
  }: { states: { mark: string; label: string; count: number }[]; onopen: () => void } = $props();

  const total = $derived(states.reduce((sum, s) => sum + s.count, 0));
  const done = $derived(states.find((s) => s.mark === "x")?.count ?? 0);
  /** The further along, the more ink. */
  const color = (i: number) =>
    i === 0
      ? "var(--panel-2)"
      : `color-mix(in srgb, var(--accent) ${Math.round(((i + 1) / states.length) * 100)}%, var(--panel-2))`;
  const arcs = $derived.by(() => {
    let from = 0;
    return states
      .map((s, i) => ({ ...s, color: color(i) }))
      .toReversed()
      .flatMap((s) => {
        const share = total ? s.count / total : 0;
        const arc = { ...s, share, from };
        from += share;
        return share && s.mark !== " " ? [arc] : [];
      });
  });
</script>

<h3>Tasks</h3>
<div class="ring">
  <svg viewBox="0 0 120 120" role="img" aria-label="{done} of {total} done">
    <circle cx="60" cy="60" r="52" stroke="var(--panel-2)" />
    {#each arcs as arc (arc.mark)}
      <circle
        cx="60"
        cy="60"
        r="52"
        pathLength="100"
        stroke={arc.color}
        stroke-dasharray="{Math.max(arc.share * 100 - (arc.share < 1 ? 1 : 0), 0.5)} 100"
        stroke-dashoffset={-arc.from * 100}
      />
    {/each}
    <text x="60" y="66">{total ? Math.round((done / total) * 100) : 0}%</text>
  </svg>
  <ul>
    {#each states as s, i (s.mark)}
      <li>
        <button class="ghost" onclick={onopen}>
          <i style:background={color(i)}></i>
          <span>{s.label}</span>
          <b>{s.count}</b>
        </button>
      </li>
    {/each}
  </ul>
</div>

<style>
  .ring {
    display: flex;
    align-items: center;
    flex: 1;
    gap: 20px;
    margin-top: 12px;
  }
  svg {
    flex: none;
    width: 120px;
    height: 120px;
  }
  circle {
    fill: none;
    stroke-width: 9;
    transform: rotate(-90deg);
    transform-origin: center;
    transition: stroke-dasharray var(--move);
  }
  text {
    fill: var(--text);
    font: 400 28px var(--title);
    text-anchor: middle;
  }
  ul {
    flex: 1;
    min-width: 0;
    margin: 0 -8px 0 0;
    padding: 0;
    list-style: none;
  }
  button {
    width: 100%;
    height: 28px;
    min-height: 0;
    padding: 0 8px;
    gap: 8px;
    font-size: 13px;
  }
  button span {
    flex: 1;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    box-shadow: 0 0 0 1px var(--line);
  }
  b {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }
</style>
