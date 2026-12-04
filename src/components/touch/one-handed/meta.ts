import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "OneHanded",
  status: "experimental",
  category: "touch",
  since: "0.4.0",
  summary: "One-handed mode for phone layouts: the app slides down into the thumb's reach (edge swipe, double tap, button, bind:active), optional thumb-side narrowing and a thumb-zone heat guide.",
  composedOf: ["IconButton"],
  behaviors: ["motion engine", "swipe"],
});
