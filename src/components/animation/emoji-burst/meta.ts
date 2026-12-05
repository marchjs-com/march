import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "EmojiBurst",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "Emoji or stickers bursting out of something (a like, a sent message, a level up): it wraps its child and bursts when it is pressed or each time a value changes, or emojiBurst(el) from code; each piece flies its own arc with spread, distance, gravity and spin in the fx layer and cleans up; a light buzz; skipped under reduced motion.",
  composedOf: [],
  behaviors: ["motion engine (play)", "march/behaviors/haptic", "fx layer (openLayer)"],
});
