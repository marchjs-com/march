import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DependencyTree",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "What a package or task depends on as an indented tree with guide lines: name, version, note and status per row, repeats marked deduped (a jump to the first), cycles flagged, a summary of counts, a filter that keeps the path to hits, the chosen row's path from the root, expand / collapse all.",
  composedOf: ["TreeView", "SearchBox", "StatusDot", "Badge", "Button", "Breadcrumbs"],
  behaviors: ["tree keyboard model", "virtual list"],
});
