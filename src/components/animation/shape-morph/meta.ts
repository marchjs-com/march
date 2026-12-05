import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ShapeMorph",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "A picture, an avatar or a colour field whose outline flows from one shape into the next (circle, square, triangle, diamond, hexagon, star, blob, flower): the clip-path morphs on the motion engine and an interrupted morph goes on from the outline on screen; it cycles through a list while on screen, follows a shape you set, or takes a shape on hover.",
  composedOf: [],
  behaviors: ["motion engine (shapeMorph)"],
});
