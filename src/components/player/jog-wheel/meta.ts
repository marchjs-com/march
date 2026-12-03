import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "JogWheel",
  status: "experimental",
  since: "0.3.0",
  summary: "DJ-style scrub wheel (role slider over the time): drag around to scrub, a flick coasts on the motion engine, detent ticks, spins with playback like a record; seeks a MediaPlayer.",
  category: "player",
  composedOf: [],
  behaviors: ["drag (track, arrowStep)", "swipe (fling)", "motion engine"],
  hubs: [],
});
