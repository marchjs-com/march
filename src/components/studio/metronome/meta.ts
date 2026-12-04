import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Metronome",
  status: "experimental",
  since: "0.3.0",
  summary: "A metronome: tempo knob, nudge and tap tempo, 2/4 … 9/8 with groupings (aksak 2+2+2+3), accents, subdivisions, sound on / off, speed trainer, count-in; a swinging pendulum and beat dots synced to the audio clock (dots only under reduced motion). `countIn()` for recorders.",
  category: "studio",
  composedOf: ["Knob", "IconButton", "Button", "Segmented"],
  behaviors: ["music clock (march/studio/clock)", "motion engine"],
  hubs: [],
});
