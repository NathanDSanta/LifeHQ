<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import Editor from "../editor/Editor.svelte";
  import Backlinks from "./Backlinks.svelte";
  import Banner from "./Banner.svelte";
  import { wantsBanner } from "./banner";

  let { path, focused }: { path: string; focused: boolean } = $props();

  const content = $derived(noteIndex.notes.find((n) => n.path === path)?.content ?? "");
  const showBanner = $derived(wantsBanner(app.settings.banners, path, content));
</script>

<div class="note-pane">
  <div class="scroll">
    <div class="page">
      {#if showBanner}<Banner {path} {content} />{/if}
      {#key path}<Editor {path} {focused} />{/key}
    </div>
  </div>
  <Backlinks {path} />
</div>

<style>
  .note-pane {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .page {
    max-width: 48rem;
    margin: 0 auto;
    padding: 1rem 1.5rem 0;
  }
</style>
