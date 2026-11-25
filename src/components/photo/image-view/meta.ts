import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ImageView",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "Shows an image through a march/image edit list: CPU prefix cached, colour ops as one LUT on the GPU (Canvas 2D fallback, CSS preview while busy), preview resolution while dragging, crossfades, hold or split to compare with the original, optional zoom and pan (ZoomPan).",
  composedOf: ["BeforeAfter", "Badge", "ZoomPan"],
  behaviors: ["march/image pipeline", "WebGL2 LUT view", "motion engine (play)", "still()"],
  hubs: [],
});
