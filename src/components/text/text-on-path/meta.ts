import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TextOnPath",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "Text set along a curve (arc, wave, circle, line or your own SVG path): slides into place, flows along the path like a ticker or spins around a circle badge; real SVG text with one accessible name.",
  composedOf: [],
  behaviors: ["motion engine"],
});
