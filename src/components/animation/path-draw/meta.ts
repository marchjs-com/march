import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PathDraw",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "Line art that draws itself: a signature, a route, a logo, a hand-drawn underline; strokes draw in one after another on the motion engine (drawPath: normalized length, no measuring), a fill fades in after them; it draws once in view, on mount, on hover or on a signal, or loops (draw, hold, erase); paths given as data or your own <svg>; drawn at once under reduced motion.",
  composedOf: [],
  behaviors: ["motion engine (drawPath, play)"],
});
