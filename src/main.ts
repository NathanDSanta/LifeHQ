import { mount } from "svelte";
import "./styles.css";
import App from "./App.svelte";
import Companion from "./Companion.svelte";

// The desktop companion window opens the same page with ?view=companion.
const isCompanion = new URLSearchParams(location.search).get("view") === "companion";
mount(isCompanion ? Companion : App, { target: document.getElementById("app")! });
