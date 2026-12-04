import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TimeTracker",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Track time on tasks and projects: start / stop with a live elapsed time, the week as seven growing bars, entries grouped by day with totals, description, start and end edited in place, manual entries, delete with undo; plain JSON entries through bind:entries.",
  composedOf: ["TextInput", "TimeInput", "ChoicePicker", "Button", "IconButton", "StatusDot", "LiveStatus", "Empty", "Toast"],
  behaviors: ["date"],
  hubs: [],
});
