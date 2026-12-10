import { mount } from "svelte";
import "./styles.css";

// The other windows open the same page with ?view=companion, ?view=hub or ?view=dashboard.
// Each root is its own chunk, so a window only downloads and parses what it shows.
const view = new URLSearchParams(location.search).get("view");
const load =
  view === "companion"
    ? () => import("./Companion.svelte")
    : view === "hub"
      ? () => import("./HubWindow.svelte")
      : view === "dashboard"
        ? () => import("./DashboardWindow.svelte")
        : () => import("./App.svelte");

load().then(({ default: Root }) => mount(Root, { target: document.getElementById("app")! }));
