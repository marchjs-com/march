import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MatchTimeline",
  status: "experimental",
  category: "sports",
  since: "0.4.0",
  summary: "A match minute by minute: a strip with every goal and card over the 90 minutes, events on a centre line (home on one side, away on the other) with goals and the running score, cards drawn as cards, substitutions and VAR checks; filter goals or cards, newest or oldest first; a new live event slides in.",
  composedOf: ["Segmented", "Avatar"],
  behaviors: ["animateList"],
});
