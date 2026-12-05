import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MorphIcon",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "An icon that turns into another instead of swapping: menu ↔ close, play ↔ pause, plus ↔ check, minus, arrows, chevrons, stop, or your own shapes with the same commands; the outline tweens point by point on the motion engine (spring, interruptible), at once under reduced motion; put it in an IconButton or a Button, or give it a label alone.",
  composedOf: [],
  behaviors: ["motion engine (morphIcon, MORPH_ICONS)"],
});
