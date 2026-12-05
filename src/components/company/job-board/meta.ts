import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "JobBoard",
  status: "experimental",
  category: "company",
  since: "0.4.0",
  summary: "Open positions with filters: a search, team, work type and remote filter chips with live counts (FilterChipBar), the number found, job cards (title, team, place, badges, a New mark, pay, tags, Apply and Details) that glide as filters change, and an empty state that offers to clear them.",
  composedOf: ["SearchBox", "FilterChipBar", "Badge", "Button", "Empty"],
  behaviors: ["animateList"],
});
