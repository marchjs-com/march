import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VectorPlayer",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "Plays vector animations in March's own JSON format (march.vector/v1): layers of paths and shapes with keyframed position, scale, rotation, opacity, stroke drawing and path morphing, theme colours; the SVG is built once and each frame of the motion clock writes only what changed; plays while on screen, loops, named markers (play \"intro\", loop \"idle\"), speed, bind:time / bind:playing, optional play / pause and scrub bar; reduced motion shows the poster frame.",
  composedOf: ["IconButton", "MorphIcon", "Slider"],
  behaviors: ["motion engine (onFrame, ease, interpolatePath)"],
});
