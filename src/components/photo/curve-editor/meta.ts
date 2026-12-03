import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CurveEditor",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "Tone curves for march/image's curves op (RGB and each channel): add, drag and remove points, keyboard editing, the op's own spline drawn, histogram behind, glides back on reset.",
  composedOf: ["Segmented", "IconButton"],
  behaviors: ["drag (track)", "motion engine (animateValue)", "march/image (curveTable)"],
  hubs: [],
});
