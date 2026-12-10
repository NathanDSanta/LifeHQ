import { mount } from "svelte";
import "./styles.css";

// The other windows open the same page with ?view=companion or ?view=hub.
// Each root is its own chunk, so the 2D app never downloads or parses Three.js.
const view = new URLSearchParams(location.search).get("view");
const load =
  view === "companion"
    ? () => import("./Companion.svelte")
    : view === "hub"
      ? () => import("./HubWindow.svelte")
      : () => import("./App.svelte");

load().then(({ default: Root }) => mount(Root, { target: document.getElementById("app")! }));
