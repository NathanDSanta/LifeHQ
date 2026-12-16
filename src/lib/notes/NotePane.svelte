<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import Editor from "../editor/Editor.svelte";
  import Backlinks from "./Backlinks.svelte";
  import Banner from "./Banner.svelte";
  import { wantsBanner } from "./banner";
  import { isContact, readContact } from "./contact";
  import ContactCard from "./ContactCard.svelte";
  import ContactGallery from "./ContactGallery.svelte";
  import PlaceCard from "./PlaceCard.svelte";
  import { isPlace, pictureFolder, readPlace } from "../places/places";

  let { path, focused }: { path: string; focused: boolean } = $props();

  const content = $derived(noteIndex.notes.find((n) => n.path === path)?.content ?? "");
  const contact = $derived(isContact(content));
  const photo = $derived(contact ? readContact(path, content).photo : null);
  const place = $derived(!contact && isPlace(content));
  const picture = $derived(place ? readPlace(path, content).picture : null);
  const showBanner = $derived(
    !contact && !place && wantsBanner(app.settings.banners, path, content),
  );
</script>

<div class="note-pane">
  <div class="scroll">
    <div class="page">
      {#if contact}<ContactCard {path} {content} />
      {:else if place}<PlaceCard {path} {content} />
      {:else if showBanner}<Banner {path} {content} />{/if}
      {#key path}<Editor {path} {focused} />{/key}
      {#if contact}<ContactGallery {path} current={photo} />{/if}
      {#if place}
        <ContactGallery
          {path}
          current={picture}
          folder={pictureFolder(path)}
          field="picture"
          useLabel="Use as the picture"
        />
      {/if}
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
    container-type: inline-size;
    /* Use the width, keeping comfortable side margins that grow with the pane. */
    padding: 0.5rem clamp(1rem, 5%, 4rem) 0;
  }
</style>
