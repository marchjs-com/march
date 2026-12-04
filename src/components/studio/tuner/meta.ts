import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Tuner",
  status: "experimental",
  since: "0.3.0",
  summary: "A chromatic and instrument tuner: pitch from the microphone or any march/audio source (YIN, march/av/pitch), note, octave and cents on a Gauge needle with a ±5 cent green zone and a strobe band; guitar, bass, ukulele, violin, bağlama presets, reference A4 430–450 Hz, Do Re Mi names.",
  category: "studio",
  composedOf: ["Gauge", "Segmented", "NumberInput", "Button"],
  behaviors: ["audio source", "pitch detection (march/av/pitch)", "motion engine"],
  hubs: [],
});
