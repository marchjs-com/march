import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "HandMark",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "A hand-drawn mark that draws itself on text when it comes into view: underline, wavy underline, circle, box, marker highlight, strike-through, cross-out or brackets; wrapped lines get their own strokes.",
  composedOf: [],
  behaviors: ["motion engine (drawPath)", "visible", "resize"],
});
