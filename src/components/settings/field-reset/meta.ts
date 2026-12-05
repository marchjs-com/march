import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FieldReset",
  status: "experimental",
  category: "settings",
  since: "0.4.0",
  summary: "The small reset-to-default button beside one field: shown only while the value differs from its default, its tip names the default (\"Reset to: Light\"), a press puts it back with a short spin of the icon and can offer Undo in a toast.",
  composedOf: ["IconButton", "Toast"],
  behaviors: ["motion engine", "core/equal.ts"],
});
