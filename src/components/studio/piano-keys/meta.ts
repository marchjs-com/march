import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PianoKeys",
  status: "experimental",
  since: "0.3.0",
  summary: "A playable piano keyboard: real key geometry, velocity from the press position, glissando, multi-touch, computer keys with octave shift and sustain, highlighted and controlled notes; never mirrored.",
  category: "studio",
  composedOf: [],
  behaviors: ["drag (track)", "roving focus", "motion engine (play)"],
  hubs: [],
});
