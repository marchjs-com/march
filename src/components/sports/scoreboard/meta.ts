import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Scoreboard",
  status: "experimental",
  category: "sports",
  since: "0.4.0",
  summary: "A live score as a broadcast shows it: crests and names, score digits that roll on a goal (CountRoll) with a flash on the scoring side, the minute with added time or a running clock, a pulsing Live, scorers under each side and stat bars that grow from the middle; size sm is a one-line ticker.",
  composedOf: ["CountRoll", "Avatar", "Badge", "Progress"],
  behaviors: ["ui/clock secondBeat", "motion engine (play)"],
});
