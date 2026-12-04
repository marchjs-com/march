import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Countdown",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Counts down to a moment in days, hours, minutes and seconds as split-flap cards, rolling digits, rings or text, then shows a replaceable end state.",
  composedOf: ["CountRoll", "ProgressRing"],
  behaviors: [],
  hubs: [],
});
