<script lang="ts">
  import { onMount } from "svelte";
  import type { Vault } from "../../vault/vault";

  /** Loose papers on the desk: a scratch pad saved as a note in your vault. */
  let { vault }: { vault: Vault } = $props();

  const PATH = "Hub/Desk papers.md";
  let text = $state("");
  let saved = $state(true);
  let timer: ReturnType<typeof setTimeout> | undefined;

  onMount(() => {
    vault.read(PATH).then(
      (t) => (text = t),
      () => (text = ""),
    );
    return () => {
      if (!saved) void save();
    };
  });

  function edit(value: string) {
    text = value;
    saved = false;
    clearTimeout(timer);
    timer = setTimeout(save, 600);
  }

  async function save() {
    await vault.save(PATH, text);
    saved = true;
  }
</script>

<div class="desk">
  <textarea
    class="paper"
    value={text}
    oninput={(e) => edit(e.currentTarget.value)}
    placeholder="Scribble something…"
    spellcheck="false"></textarea>
  <span class="state">{saved ? `Saved in ${PATH}` : "Saving…"}</span>
</div>

<style>
  .desk {
    position: relative;
    height: 100%;
    padding: 1rem 1.4rem 1.6rem;
    background: color-mix(in srgb, #6b4a33 35%, var(--bg));
  }
  .paper {
    width: 100%;
    height: 100%;
    resize: none;
    border: none;
    border-radius: 3px;
    padding: 1.2rem 1.4rem 1rem 3rem;
    color: #2b2b36;
    font:
      1rem/1.75rem "Segoe Print",
      "Comic Sans MS",
      cursive;
    background:
      linear-gradient(90deg, transparent 2.3rem, #f1a0a0 2.3rem 2.4rem, transparent 2.4rem),
      repeating-linear-gradient(#fffdf5 0 1.7rem, #b9d3ee 1.7rem 1.75rem);
    background-position: 0 0.6rem;
    box-shadow:
      0 2px 0 #e9e4d4,
      0 4px 0 #dcd6c4,
      0 8px 18px rgb(0 0 0 / 0.35);
    transform: rotate(-0.6deg);
  }
  .paper:focus {
    outline: none;
  }
  .state {
    position: absolute;
    right: 1.4rem;
    bottom: 0.3rem;
    font-size: 0.72rem;
    opacity: 0.6;
  }
</style>
