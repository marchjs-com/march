import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FieldRepeater",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "Repeatable field groups (add another phone, address, guest): bind:value array of records, a render function per row (value, setter, index), add from a template, remove, duplicate, reorder by drag or the move buttons, min / max with hints, rows rise in and glide, focus moves to the new row, an empty state.",
  composedOf: ["RowTools", "IconButton", "Button", "Empty", "LiveStatus"],
  behaviors: ["march/behaviors/sortable", "motion engine"],
});
