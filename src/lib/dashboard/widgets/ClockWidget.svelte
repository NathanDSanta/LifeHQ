<script lang="ts">
  import { onMount } from "svelte";

  let now = $state(new Date());
  onMount(() => {
    const timer = setInterval(() => (now = new Date()), 1000);
    return () => clearInterval(timer);
  });
</script>

<div class="clock">
  <div class="time">{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
  <div class="muted">
    {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
  </div>
</div>

<style>
  .clock {
    display: grid;
    place-content: center;
    height: 100%;
    text-align: center;
  }
  .time {
    font-size: clamp(1.8rem, 6cqi, 4.5rem);
    font-weight: 700;
    letter-spacing: -0.03em;
    background: linear-gradient(90deg, var(--accent), var(--accent-2));
    background-clip: text;
    color: transparent;
  }
</style>
