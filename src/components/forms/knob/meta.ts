import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Knob",
  status: "experimental",
  since: "0.3.0",
  summary: "Rotary control (role slider): drag up or around, wheel, keys, double click resets; bipolar arc from the centre, ticks, a cap that glides on the motion engine.",
  category: "forms",
  composedOf: [],
  behaviors: ["drag (track, arrowStep)", "motion engine"],
  hubs: [],
});
