import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BentoGrid",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "A grid of tiles of different sizes (1×1, 2×1, 2×2 … any span) packed densely, as many columns as fit; tiles with media, icon, title and body rise in one after another and lift or tilt under the pointer; edit mode reorders them by drag or keyboard and resizes them by the corner handle or Shift + arrows.",
  composedOf: ["Card", "IconButton"],
  behaviors: ["march/behaviors/sortable", "drag", "motion engine"],
});
