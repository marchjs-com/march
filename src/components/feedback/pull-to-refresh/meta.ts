import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PullToRefresh",
  status: "experimental",
  frozen: "2026-11-20",
  category: "feedback",
  since: "0.1.0",
  summary: "Pull a scroll area down (touch or mouse) past a threshold to run an async refresh; spinner, arrow, dots, blob or ring indicator, haptic at the threshold, keyboard button, live status.",
  composedOf: ["Button"],
  behaviors: ["motion engine", "swipe", "haptic"],
  hubs: ["d"],
});
