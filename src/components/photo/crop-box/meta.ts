import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CropBox",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "A crop frame over any content: 0–1 rect plus angle, 8 handles keeping the aspect, draw a new frame, aspect presets, circle shape, thirds / golden / diagonal guides, auto-straighten (detectHorizon), spring into place on release, keyboard.",
  composedOf: ["Segmented", "Button", "IconButton"],
  behaviors: ["drag › track", "arrowStep", "motion engine track (spring)", "observeSize", "detectHorizon"],
  hubs: [],
});
