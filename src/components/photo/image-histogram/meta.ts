import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ImageHistogram",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "Photo histogram on a canvas: RGB blended, luminance line, per-channel rows; clipping warnings as toggle buttons (onClip); bins morph on the motion engine; spoken tone summary.",
  composedOf: ["IconButton"],
  behaviors: ["canvas", "motion engine (animateValue)", "march/image (histogram)"],
  hubs: [],
});
