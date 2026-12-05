import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "KineticText",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "Text that moves in: typed, scrambled, word by word, letter by letter, line by line or with any march/motion/text animation; plays in view, at mount, on hover or on demand, loops; readable all along.",
  composedOf: [],
  behaviors: ["motion engine", "march/motion/text", "visible"],
});
