import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CursorTrail",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "A playful trail that follows the pointer over an area or the whole page: dots in the HADİ colours, a ribbon line or emoji; the head chases the pointer and each piece the one before it on one motion-clock loop (transforms only) that sleeps when settled; never for touch, off under reduced motion; decoration that never takes the pointer.",
  composedOf: ["Portal"],
  behaviors: ["motion engine (onFrame)"],
});
