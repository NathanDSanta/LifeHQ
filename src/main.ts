import { mount } from "svelte";
import "./styles.css";

// A popped-out dashboard opens the same page with ?view=dashboard. Each root is its own
// chunk, so a window only downloads and parses what it shows.
const view = new URLSearchParams(location.search).get("view");
const load =
  view === "dashboard" ? () => import("./DashboardWindow.svelte") : () => import("./App.svelte");

load().then(({ default: Root }) => mount(Root, { target: document.getElementById("app")! }));
