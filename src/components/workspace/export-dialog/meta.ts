import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ExportDialog",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "The export window of a table: CSV, TSV, JSON or Excel .xlsx; which columns in which order (drag or keyboard), all / filtered / selected rows, file name, header row, separator and decimal mark, and a live preview of the file's first rows.",
  composedOf: ["Dialog", "ChoicePicker", "Checkbox", "TextInput", "Toggle", "Button", "CodeView"],
  behaviors: ["march/behaviors/sortable", "Excel writer loaded on demand"],
});
