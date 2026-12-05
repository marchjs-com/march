import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TreeSelect",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "Pick from a hierarchy in a field that opens a Popover with a TreeView: one node, or several with tri-state checkboxes (a parent checks its children, mixed when partly checked); the topmost fully checked nodes show as removable Chips with +N; a filter keeps the path to every hit; the tree opens expanded to the chosen nodes; chips pop in.",
  composedOf: ["Popover", "TreeView", "SearchBox", "Checkbox", "Chip", "Badge", "Button", "IconButton"],
  behaviors: ["motion engine (chips pop in)", "dismiss (through Popover)"],
});
