import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BulkEditTable",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "Spreadsheet-like editor for many records of one schema: paste from Excel / Sheets with typed reading, range selection, fill down and fill handle, add / duplicate / delete rows, schema validation with an error summary, undo / redo, changed-cell marks.",
  composedOf: ["DataGrid", "Button", "IconButton", "LiveStatus"],
  behaviors: ["drag", "motion engine", "schema", "undo", "clipboard"],
  hubs: [],
  barrel: false,
});
