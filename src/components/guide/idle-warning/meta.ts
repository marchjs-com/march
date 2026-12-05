import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "IdleWarning",
  status: "experimental",
  category: "guide",
  since: "0.4.0",
  summary: "The idle-timeout warning: after `timeout` of inactivity (IdleManager) a Dialog asks \"Are you still there?\" with a ProgressRing counting the last minute down; Stay signed in and Sign out now are hooks (promises, busy), onTimeout runs when the count ends; activity inside the dialog never closes it silently; announced once, then every 15 s.",
  composedOf: ["Dialog", "Button", "ProgressRing", "LiveStatus"],
  behaviors: ["march/managers/idle (activity, pause)", "motion engine (the ring)"],
});
