import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FunctionPlot",
  status: "experimental",
  category: "calc",
  since: "0.4.0",
  summary: "Graphing calculator: formulas of x (sin(x), x^2 − 2, a·cos(b x)) drawn together on one LineChart, each in its own colour; a wrong formula says where while the others keep drawing; letters other than x become parameter sliders that can play, and the curves morph as they move; zoom buttons and drag to zoom, bind:domain.",
  composedOf: ["LineChart", "TextInput", "Slider", "IconButton", "Button"],
  behaviors: ["compileExpression (no eval)", "motion clock (onFrame) for a playing parameter"],
});
