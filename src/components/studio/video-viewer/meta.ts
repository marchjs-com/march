import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VideoViewer",
  status: "experimental",
  since: "0.3.0",
  summary: "The program monitor of an editor: a studio project drawn at the playhead on a letterboxed cinematic stage, with guides, timecode, glass transport controls (frame step, J/K/L shuttle, loop), proxy / full quality, zoom and fullscreen; an overlay slot for tracking boxes and hotspots.",
  category: "studio",
  composedOf: ["IconButton"],
  behaviors: [],
  hubs: [],
});
