import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TimeZoneConverter",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Time zones on one 24-hour ruler: a cursor across every row (drag or keys), local times, offsets, the difference and +1 day to the home zone, night shading, a working-hours band; add by city search, remove, reorder; summer time from Intl.",
  composedOf: ["Combobox", "RowTools", "Badge", "PeriodNav"],
  behaviors: ["track", "arrowStep", "animateList", "play"],
  hubs: [],
});
