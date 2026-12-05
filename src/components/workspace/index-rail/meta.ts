import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "IndexRail",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "The A–Z rail beside a long list on a phone: press or slide a finger to jump, a bubble shows the letter, a haptic tick per letter; the locale's alphabet (Turkish under tr), letters without entries dimmed and skipped, folds into dots when short; one slider for the keyboard and screen readers.",
  composedOf: [],
  behaviors: ["drag (track)", "haptic", "motion engine"],
});
