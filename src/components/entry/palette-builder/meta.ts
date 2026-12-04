import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PaletteBuilder",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "Build a colour palette from a base colour: harmonies in OKLCH, lock and shuffle, edit a colour, WCAG contrast matrix, export as CSS, JSON or March theme tokens; changed swatches cross-fade.",
  composedOf: ["Swatch", "ChoicePicker", "Segmented", "Button", "IconButton", "CopyButton", "Badge", "Spinner", "SectionLabel", "ColorInput", "ColorPicker"],
  behaviors: ["motion engine", "roving focus"],
  hubs: [],
});
