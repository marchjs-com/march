import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "GroupedList",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "A long list in groups with sticky headers: grouped by a key (first letter by default) or given groups, headers fold their group with a count, an A–Z IndexRail that jumps and follows the scroll, ListRow rows or your own, single or multiple selection, drag to reorder within and between groups.",
  composedOf: ["ListRow", "Badge", "Empty", "IndexRail"],
  behaviors: ["sortable", "roving-focus", "motion engine"],
});
