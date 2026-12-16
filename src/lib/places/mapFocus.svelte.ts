import { app } from "../app/state.svelte";

/** Which pin the map should show next, set by "Show on map" on a place note. */
class MapFocus {
  pin = $state<string | null>(null);

  show(id: string) {
    this.pin = id;
    app.go("map");
  }
}

export const mapFocus = new MapFocus();
