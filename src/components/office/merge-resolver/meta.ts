import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MergeResolver",
  status: "experimental",
  since: "0.4.0",
  summary: "Settle the conflicts of a three-way merge: march/diff's diff3 folds what merged by itself, every conflict is a card with ours and theirs side by side (changed words marked, the base on request) and one press takes ours, theirs, both in either order or your own text. Progress, n / p and the mini-map walk the conflicts, o / t / b decide; the merged text comes back as you go.",
  category: "office",
  composedOf: ["Button", "IconButton", "Progress", "Textarea"],
  behaviors: ["motion engine (play: settle, unfold, pulse)", "march/diff (merge3, resolveMerge)", "ui/highlight (syntax colours)", "announcer (progress)"],
  hubs: [],
});
