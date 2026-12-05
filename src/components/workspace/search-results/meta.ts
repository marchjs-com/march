import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SearchResults",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "A search page's results: field, type tabs with counts, saved searches, count line, \"Did you mean\" (given or from a vocabulary), the query's words marked in titles and snippets (accents and Turkish i folded), loading skeleton, empty state with tips, groups and load more; arrow keys walk the results.",
  composedOf: ["SearchBox", "ListRow", "Chip", "Button", "Skeleton", "Empty", "FilterChipBar"],
  behaviors: ["roving-focus", "motion engine"],
});
