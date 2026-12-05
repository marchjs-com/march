import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "RecipeCard",
  status: "experimental",
  category: "life",
  since: "0.4.0",
  summary: "A recipe to cook from: photo, time and tags; a serving scaler that rescales every amount as kitchen fractions (1½, ¾), units as written, metric or imperial; ingredients to tick off; steps with the current one lit and a Countdown ring timer each; a keep-the-screen-on button (WakeLockToggle).",
  composedOf: ["Picture", "IconButton", "Button", "Segmented", "Checkbox", "Badge", "Countdown", "WakeLockToggle"],
  behaviors: ["convert() of UnitPicker", "motion engine (play)"],
});
