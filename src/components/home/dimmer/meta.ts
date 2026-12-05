import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Dimmer",
  status: "experimental",
  category: "home",
  since: "0.4.0",
  summary: "A light's control as a tall pill: the fill rises with the brightness (drag up or down, arrow keys), a press turns it on and off and remembers the level, the pill glows in the light's warmth (an optional warm-to-cool Slider); onCommit when a change is finished.",
  composedOf: ["Slider"],
  behaviors: ["drag track", "motion values spring (fill)"],
});
