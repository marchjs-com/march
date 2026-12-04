import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CompareVideo",
  status: "experimental",
  since: "0.4.0",
  summary: "Two videos in step to compare a before and an after: a BeforeAfter divider over them, side by side or A/B; the second follows the first (play, pause, rate, seek, drift corrected) and one bar plays and scrubs both.",
  category: "video",
  composedOf: ["BeforeAfter", "Slider", "IconButton", "Button", "Segmented", "Badge"],
  behaviors: ["drag › track (via BeforeAfter)", "motion engine"],
  hubs: [],
});
