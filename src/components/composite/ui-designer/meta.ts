import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UiDesigner",
  status: "experimental",
  category: "composite",
  entry: "march/designer",
  since: "0.3.0",
  summary: "Drag-and-drop page designer for a .tsx file: palette of every component, the real page as the canvas (devices, zoom), layers, a props inspector; every action is a clean edit of the file, hand edits update the design.",
  composedOf: ["PropertyGrid", "SearchBox", "Segmented", "SectionLabel", "OverflowText", "Empty", "Badge", "IconButton", "Textarea", "Button", "Select", "TextInput"],
  behaviors: ["drag", "drag layer", "motion engine"],
  hubs: ["h"],
});
