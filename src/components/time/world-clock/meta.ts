import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "WorldClock",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "The time in several cities at once: analog dials (AnalogClock), flip cards (FlipClock) or big digits, each with its city, a sun or a moon for day and night, the date and the difference from your own zone (+3 h, tomorrow); a grid or a list; editable adds cities with TimeZonePicker and removes them; one second beat for the digits, cities pop in.",
  composedOf: ["AnalogClock", "FlipClock", "TimeZonePicker", "IconButton"],
  behaviors: ["ui/clock secondBeat", "motion engine (play)"],
});
