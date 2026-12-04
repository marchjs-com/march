import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Mixer",
  status: "experimental",
  since: "0.3.0",
  summary: "The mixing console of a studio: a strip per sound track (order and colours), bus strips and a sticky master with a limiter; changes go through studio operations, one undo step per drag; live meters with an audio engine.",
  category: "studio",
  composedOf: ["MixerStrip"],
  behaviors: ["roving focus"],
  hubs: [],
});
