import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "GestureHint",
  status: "experimental",
  category: "touch",
  since: "0.4.0",
  summary: "An animated finger (own drawing) showing a gesture on a target: tap, double tap, long press, swipe, drag, pinch, scroll; ripple, trail, caption, closes on first interaction, \"don't show again\".",
  composedOf: ["Button"],
  behaviors: ["motion engine", "positioning", "layers"],
});
