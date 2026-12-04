import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ModeDial",
  status: "experimental",
  since: "0.3.0",
  summary: "The camera mode picker: uppercase labels in a row that slides the active one to the middle, a gliding accent dot, tap / swipe / arrow keys (radio group, RTL mirrored).",
  category: "capture",
  composedOf: [],
  behaviors: ["swipe", "roving focus", "slidingIndicator", "observeSize", "play (slide)"],
  hubs: [],
});
