import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ZoomControl",
  status: "experimental",
  since: "0.3.0",
  summary: "Camera zoom pills (.5 · 1× · 2 · 3) that pop on a tap; press and drag opens a log-scale fine dial (also a keyboard slider); pinchZoom() for two-finger pinch on a viewfinder.",
  category: "capture",
  composedOf: [],
  behaviors: ["drag (pointerDrag, arrowStep)", "play (pop)"],
  hubs: [],
});
