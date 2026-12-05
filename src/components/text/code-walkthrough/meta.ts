import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CodeWalkthrough",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "A step-by-step code tour: the code stays in view while the notes scroll; each note's lines light up and the rest dims, the code scrolls to them; prev / next, bind:step, split or stacked layout.",
  composedOf: ["CodeView", "IconButton"],
  behaviors: ["scroll sync (visible)", "media query", "motion engine"],
});
