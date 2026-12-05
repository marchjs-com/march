import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MonthPicker",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Pick a month (\"YYYY-MM\") or, with view=\"year\", a year: a field opens a year header and a 3 × 4 grid of the locale's month names (a decade of years), the year in the header jumps to the years; arrow keys across the year's edge, PageUp / PageDown change the year, min / max, a slide on the motion engine; inline too.",
  composedOf: ["PeriodNav", "Button", "Popover"],
  behaviors: ["list-nav (moveCursor)", "motion engine"],
});
