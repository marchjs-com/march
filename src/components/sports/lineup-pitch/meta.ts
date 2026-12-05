import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LineupPitch",
  status: "experimental",
  category: "sports",
  since: "0.4.0",
  summary: "A lineup on the pitch: the formation (4-3-3) places the goalkeeper and every line; each player a shirt with the number (Avatar in the team colour), the name under it, a captain mark; another formation (ChoicePicker) makes the players glide to their new places; editable swaps two pressed players.",
  composedOf: ["Avatar", "ChoicePicker"],
  behaviors: ["roving focus", "CSS transition on translate (container units)"],
});
