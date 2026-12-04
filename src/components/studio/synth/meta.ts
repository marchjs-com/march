import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Synth",
  status: "experimental",
  since: "0.3.0",
  summary: "Instrument panel over the march/studio synth: presets, oscillators, filter, envelope curves with draggable handles, LFO, master and a playable keyboard; bind:patch JSON, injectable engine, opt-in MIDI.",
  category: "studio",
  composedOf: ["Knob", "Segmented", "ChoicePicker", "Button", "IconButton", "PianoKeys"],
  behaviors: ["drag (track, arrowStep)", "Web Audio (march/studio/synth)", "Web MIDI (opt-in)"],
  hubs: [],
});
