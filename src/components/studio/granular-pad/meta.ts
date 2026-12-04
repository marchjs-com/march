import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "GranularPad",
  status: "experimental",
  since: "0.3.0",
  summary: "Granular synthesis on an XY pad over the sound's waveform (position × density), freeze, grain size / pitch / spread / scatter knobs and a particle view of the grains; a synthesized pad tone by default.",
  category: "studio",
  composedOf: ["Waveform", "Knob", "Toggle", "IconButton"],
  behaviors: ["drag (track)"],
  hubs: [],
});
