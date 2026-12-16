<script lang="ts">
  /** One option in the creator: a little picture of it, or its name until the picture is ready. */
  let {
    label,
    image,
    on,
    still = false,
    onclick,
  }: {
    label: string;
    image?: string;
    on: boolean;
    /** No picture is coming, so don't show the loading dot. */
    still?: boolean;
    onclick: () => void;
  } = $props();
</script>

<button class="tile" class:on {onclick} title={label} aria-pressed={on}>
  {#if image}
    <img src={image} alt="" draggable="false" />
  {:else if !still}
    <span class="wait"></span>
  {/if}
  <span class="label">{label}</span>
</button>

<style>
  .tile {
    position: relative;
    aspect-ratio: 1;
    padding: 0;
    overflow: hidden;
    border-radius: 12px;
    border: 2px solid transparent;
    background: radial-gradient(circle at 50% 35%, #2c3160, #151832);
    transition:
      transform var(--quick),
      border-color var(--quick),
      box-shadow var(--quick);
  }
  .tile:hover {
    transform: translateY(-2px);
    border-color: color-mix(in srgb, var(--hl, var(--accent)) 50%, transparent);
  }
  .tile.on {
    border-color: var(--hl, var(--accent));
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--hl, var(--accent)) 25%, transparent);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    animation: fade-in var(--move);
  }
  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }
  .wait {
    position: absolute;
    inset: 30%;
    border-radius: 50%;
    background: rgb(255 255 255 / 0.06);
    animation: breathe 1.2s infinite;
  }
  @keyframes breathe {
    50% {
      opacity: 0.4;
    }
  }
  .label {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 0.9rem 0.3rem 0.3rem;
    font-size: 0.72rem;
    text-align: center;
    color: #fff;
    background: linear-gradient(transparent, rgb(8 9 24 / 0.85));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
