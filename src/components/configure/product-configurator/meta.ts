import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ProductConfigurator",
  status: "experimental",
  category: "configure",
  since: "0.4.0",
  summary: "Build a product step by step: a Stepper of choices (cards with price hints), colours (Swatch) and extras (Toggle); a preview stage that turns when dragged or spins, tinted with the chosen colour and stacking option pictures (or your own 3D view); a summary with every price and a total that glides; onDone hands over the configuration.",
  composedOf: ["Stepper", "ChoicePicker", "Swatch", "Toggle", "Picture", "Button"],
  behaviors: ["drag track (turn)", "motion clock (onFrame spin)", "motion/values tween (total)"],
});
