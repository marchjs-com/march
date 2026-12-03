import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VolumeControl",
  status: "experimental",
  since: "0.3.0",
  summary: "Mute toggle with a speaker that shows 0–3 waves and a volume slider (horizontal, vertical or in a hover popover); wheel, boost above 100 %, mono and balance; drives a MediaPlayer.",
  category: "player",
  composedOf: ["IconButton", "Slider", "Popover", "Toggle", "Knob"],
  behaviors: ["drag (arrowStep)", "positioning"],
  hubs: [],
});
