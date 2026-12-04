import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TimeRemapEditor",
  status: "experimental",
  category: "video",
  since: "0.4.0",
  summary: "Speed and time-remap panel of a clip: a speed graph (drag a segment for its speed, a key sideways, double-click to add) or the source-time graph, constant speed, reverse, freeze frame, ramp presets, frame blending and linear or smooth curves; the math is march/video/pro/remap.",
  composedOf: ["Segmented", "NumberInput", "Toggle", "Chip", "Button"],
  behaviors: ["drag (track)", "motion (play)"],
  hubs: [],
  // professional editing (heavy, for editors only): kept out of the march/video barrel, its own CDN entry
  barrel: false,
});
