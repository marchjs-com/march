import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FocusReticle",
  status: "experimental",
  since: "0.3.0",
  summary: "Tap-to-focus square that lands, settles and fades (or stays locked with an AE/AF LOCK tag), with an optional exposure slider and sun; tapPoint() helper.",
  category: "capture",
  composedOf: [],
  behaviors: ["drag (track, arrowStep)", "play (landing)"],
  hubs: [],
});
