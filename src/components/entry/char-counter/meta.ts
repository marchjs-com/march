import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CharCounter",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "The counter of a TextInput or Textarea (a value accessor, or wrapping the field): \"120 / 280\" or a filling ring, warning near the limit and danger over it, \"-12\" over; counts graphemes (emoji and Turkish letters once), words or bytes; announced only at thresholds.",
  composedOf: ["ProgressRing", "LiveStatus"],
  behaviors: ["motion engine"],
});
