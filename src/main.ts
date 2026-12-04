import { mount } from "svelte";
import "./styles.css";
import App from "./App.svelte";
import Companion from "./Companion.svelte";
import HubWindow from "./HubWindow.svelte";

// The other windows open the same page with ?view=companion or ?view=hub.
const view = new URLSearchParams(location.search).get("view");
const Root = view === "companion" ? Companion : view === "hub" ? HubWindow : App;
mount(Root, { target: document.getElementById("app")! });
