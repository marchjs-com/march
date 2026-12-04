import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VideoMonitor",
  status: "experimental",
  category: "video",
  since: "0.4.0",
  summary: "Source / program monitor of a pro editor: letterboxed picture (video or your renderer), SMPTE timecode with go-to, mark bar with in / out and markers, J-K-L transport, shuttle, safe-area guides.",
  composedOf: ["TimeRuler", "Toolbar", "IconButton", "Slider", "TextInput", "Chip", "Badge"],
  behaviors: ["motion engine (onFrame clock, play)", "drag (TimeRuler track)", "observeSize"],
  hubs: [],
  // professional editing (heavy, for editors only): kept out of the march/video barrel, its own CDN entry
  barrel: false,
});
