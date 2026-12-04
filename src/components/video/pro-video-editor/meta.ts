import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ProVideoEditor",
  status: "experimental",
  category: "video",
  since: "0.4.0",
  summary: "The professional video editor: VideoEditor's program monitor, multi-track timeline, media, text, inspector, effects and export, plus bins with smart collections, a source monitor with three-point insert / overwrite, speed ramps and freeze frames, a primary color grade and a trim monitor for ripple and roll; every edit one undoable studio operation.",
  composedOf: ["VideoEditor", "MediaBins", "VideoMonitor", "TimeRemapEditor", "TrimMonitor", "AdjustSlider", "Badge", "Button", "Empty"],
  behaviors: ["march/studio ops (installPro: three-point edits, trim mode, nest; remap time map)", "march/video/pro/color/effect (grade on the renderer)"],
  hubs: [],
  // professional editing (heavy, for editors only): kept out of the march/video barrel, its own CDN entry
  barrel: false,
});
