import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FilterChipBar",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "A row of filter chips with icons and counts: one or many on (bind:value), clear all, removable applied filters that can move to the front, scroll with faded edges and buttons, wrap or a \"+N\" menu; chips pop in and glide (FLIP), one Tab stop with arrow keys.",
  composedOf: ["Chip", "Button", "IconButton", "Menu"],
  behaviors: ["roving-focus", "motion engine"],
});
