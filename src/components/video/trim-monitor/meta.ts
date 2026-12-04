import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TrimMonitor",
  status: "experimental",
  category: "video",
  since: "0.4.0",
  summary: "Trim-mode view of a pro editor: the outgoing and incoming frames side by side, timecode and signed offset under each, ripple / roll trim buttons and keys, the active edge highlighted.",
  composedOf: ["IconButton", "Toolbar", "Chip"],
  behaviors: ["motion (play, slidingIndicator)", "observeSize"],
  hubs: [],
  // professional editing (heavy, for editors only): kept out of the march/video barrel, its own CDN entry
  barrel: false,
});
