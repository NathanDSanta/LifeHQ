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
  import ProjectCard from "./ProjectCard.svelte";
  import RepoCard from "./RepoCard.svelte";
  import { github } from "../github/githubStore.svelte";
  import { pictureFolder as repoPictures } from "../projects/repoNotes";
  import { parseNote } from "../vault/frontmatter";
  import { isPlace, pictureFolder, readPlace } from "../places/places";

  let { path, focused }: { path: string; focused: boolean } = $props();

  const content = $derived(noteIndex.notes.find((n) => n.path === path)?.content ?? "");
  const contact = $derived(isContact(content));
  const photo = $derived(contact ? readContact(path, content).photo : null);
  const place = $derived(!contact && isPlace(content));
  const noteFields = $derived(parseNote(content).fields);
  const kind = $derived(
    (noteFields.type ?? "")
      .replace(/^["']|["']$/g, "")
      .trim()
      .toLowerCase(),
  );
  const repo = $derived(kind === "repo" && noteFields.repo ? noteFields.repo : null);
  /** A project shows its repository's pull request pictures. */
  const gallery = $derived(
    repo ?? (kind === "project" && noteFields.repo ? noteFields.repo.trim() : null),
  );
  const hobbies = $derived(/^---\n(?:.*\n)*?type:\s*hobbies\s*\n/m.test(content));
  const picture = $derived(place ? readPlace(path, content).picture : null);
  const showBanner = $derived(
    !contact && !place && !repo && wantsBanner(app.settings.banners, path, content),
  );
</script>

<div class="note-pane">
  <div class="scroll">
    <div class="page">
      {#if contact}<ContactCard {path} {content} />
      {:else if place}<PlaceCard {path} {content} />
      {:else if repo}<RepoCard {path} {content} />
      {:else if showBanner}<Banner {path} {content} />{/if}
      {#if kind === "project"}<ProjectCard {path} {content} />{/if}
      {#if hobbies}
        <p class="hint">
          These hobbies also show as cards on the <button onclick={() => app.go("hobbies")}>
            Hobbies
          </button> page, and the planner gives each one its weekly time.
        </p>
      {/if}
      {#key path}<Editor {path} {focused} />{/key}
      {#if contact}<ContactGallery {path} current={photo} />{/if}
      {#if gallery}
        <ContactGallery
          {path}
          current={noteFields.banner?.replace(/^["']|["']$/g, "") ?? null}
          folder={repoPictures(gallery)}
          field="banner"
          useLabel={repo ? "" : "Use as the banner"}
          empty="Screenshots in pull requests are saved here, and you can add your own."
          canAdd
          wide
          reload={github.cache.synced ? Date.parse(github.cache.synced) : 0}
        />
      {/if}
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
  .hint {
    margin: 0.75rem 0 0;
    padding: 0.5rem 0.8rem;
    border-radius: var(--radius-sm);
    background: var(--panel-2);
    font-size: 0.86rem;
    color: var(--muted);
  }
  .hint button {
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
  }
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
