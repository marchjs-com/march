import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "InlineEdit",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "A value shown as text that becomes an editor in place: click, Enter or F2 starts, Enter saves, Escape cancels, blur saves or cancels; TextInput, Textarea or your own editor; onSave promise with busy and error states, validate, placeholder, a pencil hint, no width jump.",
  composedOf: ["TextInput", "Textarea", "IconButton", "Spinner"],
  behaviors: ["motion engine"],
});
