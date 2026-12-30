<script lang="ts">
  /** Says something is on its way, with a small ring going round. */
  let { text = "Reading it" }: { text?: string } = $props();
</script>

<p class="muted" role="status"><i></i>{text}</p>

<style>
  p {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  i {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: conic-gradient(transparent 25%, currentColor);
    mask: radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px));
    animation: round 900ms linear infinite;
  }
  @keyframes round {
    to {
      transform: rotate(1turn);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    i {
      animation: none;
    }
  }
</style>
