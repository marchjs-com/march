import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "OnboardingChecklist",
  status: "experimental",
  category: "guide",
  since: "0.4.0",
  summary: "The \"Get started\" card: a progress ring with \"3 of 5\", steps with a description, an action hook (busy, error) and an optional Skip, checks drawn as steps finish, the first open step opened for you; folds into a floating pill with the progress, dismiss, and at 100% a quiet burst and a final message; bind:done.",
  composedOf: ["ProgressRing", "ListRow", "CheckMark", "Button", "IconButton"],
  behaviors: ["motion engine", "roving focus between step headers"],
});
