import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Video360",
  status: "experimental",
  since: "0.4.0",
  summary: "360° equirectangular video or still on WebGL (the motion engine's webgl target): drag to look, wheel / pinch zoom, arrows and + / −, auto-rotation until the first touch, a compass, device motion only after a tap; the poster and a note without WebGL.",
  category: "video",
  composedOf: ["IconButton", "Spinner", "Picture"],
  behaviors: ["drag", "motion engine (webgl target, shared clock)"],
  hubs: [],
  // heavy (WebGL, the engine): kept out of the barrels, its own CDN entry (march/components/video/video-360)
  barrel: false,
});
