import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SoundPad",
  status: "experimental",
  since: "0.3.0",
  summary: "A sound-design board for procedural one-shots (whoosh, pop, click, success, error…): pads to audition, knobs to shape, a waveform preview, WAV download and the global UI sounds switch.",
  category: "studio",
  composedOf: ["Button", "Knob", "ChoicePicker", "Toggle", "Waveform"],
  behaviors: [],
  hubs: [],
});
