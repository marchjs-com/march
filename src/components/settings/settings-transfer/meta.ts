import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SettingsTransfer",
  status: "experimental",
  category: "settings",
  since: "0.4.0",
  summary: "Settings import / export: Export downloads pretty JSON; Import reads a file (drop or choose) or pasted text, checks it (JSON, unknown keys, wrong types) and shows each differing key (added / changed / removed, old → new) with a checkbox; Apply selected goes to your hook. diffSettings(a, b) is a pure helper on march/diff.",
  composedOf: ["FileUpload", "Textarea", "Checkbox", "Badge", "Button", "Alert", "Empty"],
  behaviors: ["march/diff (jsonTree)", "motion engine", "march/behaviors/dropzone (through FileUpload)"],
});
