import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Sampler",
  status: "experimental",
  since: "0.3.0",
  summary: "4×4 pad sampler over march/studio: a built-in kit rendered at runtime (no files), drop or load your own sounds, trim on a Waveform, gain, pitch, one-shot / gate / loop, choke groups, computer keys and a chromatic keys mode.",
  category: "studio",
  composedOf: ["Waveform", "Knob", "Segmented", "ChoicePicker", "Button", "PianoKeys"],
  behaviors: ["drag (track, arrowStep)", "dropzone", "list-nav (moveCursor)", "motion engine (play)", "Web Audio (march/studio/synth)"],
  hubs: [],
});
