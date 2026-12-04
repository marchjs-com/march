import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MixerStrip",
  status: "experimental",
  since: "0.3.0",
  summary: "One channel of a mixing console: LED meter, dB fader with unity mark, pan knob, mute / solo / record-arm, sends, insert slots, peak-hold readout. Controlled, or bound to a studio track / bus / master.",
  category: "studio",
  composedOf: ["LevelMeter", "Slider", "Knob", "IconButton", "Button"],
  behaviors: ["roving focus", "motion engine (play)", "audio source (march/audio)"],
  hubs: [],
});
