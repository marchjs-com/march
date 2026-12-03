import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ZoomPan",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "Zoom and pan view for a photo or canvas: wheel / pinch zoom at the cursor, drag, space + drag and middle-button pan, double-click fit ↔ 100 %, keys + − 0 1 and arrows, spring glides on the motion engine, pixel grid from 8×, a zoom bar.",
  composedOf: ["Toolbar", "IconButton", "Button"],
  behaviors: ["track", "arrowStep", "motion track (spring)", "observeSize", "still"],
  hubs: [],
});
