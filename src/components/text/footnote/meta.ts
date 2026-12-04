import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Footnote",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "A numbered note on a word: a sidenote beside the paragraph on wide screens (opens in place on narrow ones), a floating panel, or an inline note; counts itself in reading order, lights up its note on hover.",
  composedOf: ["Popover"],
  behaviors: ["media query", "motion engine"],
});
