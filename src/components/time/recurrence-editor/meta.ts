import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "RecurrenceEditor",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Repeat rule editor (RRULE): presets, every N days / weeks / months / years, weekday chips, n-th weekday, end after N times or on a date, a sentence in the locale and the next dates; pure parse / format / expand / describe.",
  composedOf: ["RadioGroup", "Segmented", "CheckboxGroup", "NumberInput", "DatePicker"],
  behaviors: ["date", "animateList", "play"],
  hubs: [],
});
