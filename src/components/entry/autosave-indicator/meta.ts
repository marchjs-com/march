import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AutosaveIndicator",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "The small status of an autosaving document: unsaved changes, saving (spinner), \"Saved · 2 minutes ago\" (live, injectable clock), error with Retry, offline (queued); driven by a status prop or by the autosave() helper (debounced through managers/rate, retry, flush on page hide); states cross-fade.",
  composedOf: ["Spinner", "Button", "LiveStatus"],
  behaviors: ["march/managers/rate", "march/managers/viewport", "motion engine"],
});
