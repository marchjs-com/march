import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ProfileCompletion",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "Profile completion meter: the percent as a ring or a bar that glides on change, the missing steps with their weights and an action each (hooks with a busy state), done ones ticked, the next best step highlighted; at 100% the list folds away under a short, quiet celebration and onComplete is called once.",
  composedOf: ["ProgressRing", "Progress", "CheckMark", "Button", "Badge"],
  behaviors: ["motion engine", "hook props (UI only)"],
});
