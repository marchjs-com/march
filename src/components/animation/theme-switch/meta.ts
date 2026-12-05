import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ThemeSwitch",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "The light / dark switch with the circular reveal: the new look grows as a circle from the switch itself (themeWave; or drip, spray, sweep, splat); as a switch a day sky turns to a starry night and the sun becomes a moon, as an icon button the rays draw away and a shadow makes a crescent; it sets the page theme or one of your own.",
  composedOf: ["Toggle", "IconButton"],
  behaviors: ["motion engine (themeWave)", "march/ui theme"],
});
