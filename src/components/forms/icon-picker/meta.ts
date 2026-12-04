import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "IconPicker",
  status: "experimental",
  frozen: "2026-11-20",
  category: "forms",
  since: "0.1.0",
  summary: "Choose an icon: a button with the chosen icon and its name opens a panel with a search (English and Turkish synonyms, typo tolerant), recently picked icons, filter chips and a grid of every icon; more icon sets (packs) as chips, several at once, load when chosen, the grid a page at a time.",
  composedOf: ["Dropdown", "SearchBox", "Chip", "IconButton", "Spinner", "Empty", "SectionLabel"],
  behaviors: ["search hub", "storage"],
  hubs: [],
});
