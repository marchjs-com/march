import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Teleprompter",
  status: "experimental",
  category: "capture",
  since: "0.3.0",
  summary: "A script that scrolls by itself at reading speed past a reading line: big type on dark glass, the paragraph at the line lit, scene notes as cue pills, speed, text size, mirror for beam-splitter glass, drag or wheel to place it; Space, arrows, + / − and Home.",
  composedOf: ["IconButton", "Slider"],
  behaviors: ["drag (place the script by hand)", "motion engine (essential frame clock for the scroll)"],
  hubs: [],
});
