import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ImportWizard",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "Import rows from CSV, TSV, Excel .xlsx or pasted cells into records of a schema in four steps: upload (separator and header row found), match columns (auto-matched by name, required fields checked), review and fix the bad cells in place, import with progress and a summary of what was skipped.",
  composedOf: ["Steps", "FileUpload", "Textarea", "Toggle", "Select", "BulkEditTable", "Alert", "Progress", "Button"],
  behaviors: ["motion engine", "Excel reader loaded on demand"],
});
