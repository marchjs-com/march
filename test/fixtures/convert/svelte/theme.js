// A Svelte store module: the current theme, shared by every component that imports it.
import { writable, derived } from "svelte/store";

export const theme = writable(localStorage.getItem("theme") ?? "light");
export const dark = derived(theme, ($theme) => $theme === "dark");

theme.subscribe((value) => {
  document.documentElement.dataset.theme = value;
  localStorage.setItem("theme", value);
});
