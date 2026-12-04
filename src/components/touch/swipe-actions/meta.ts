import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SwipeActions",
  status: "experimental",
  category: "touch",
  since: "0.4.0",
  summary: "A row that slides aside to show leading / trailing actions (RTL mirrored): full swipe runs the outermost with a stretch and a haptic, snap on the motion engine, one open per group, the same actions in a keyboard menu.",
  composedOf: ["Button", "Menu"],
  behaviors: ["swipe", "dismiss", "haptic", "motion engine"],
  hubs: [],
});
