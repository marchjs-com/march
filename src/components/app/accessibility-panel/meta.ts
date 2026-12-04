import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AccessibilityPanel",
  status: "experimental",
  category: "app",
  since: "0.4.0",
  summary: "The user's accessibility panel: text size, line height, letter spacing, an easy-to-read font, contrast, colour-vision filters, a reading ruler, a big pointer, highlighted links, focus ring, stop animations and read aloud, with a live preview; popover, drawer or inline.",
  composedOf: ["IconButton", "Button", "Toggle", "Slider", "ChoicePicker", "Popover", "Drawer", "SectionLabel"],
  behaviors: ["accessibility manager", "motion clock (reading ruler)", "speech synthesis hook"],
  hubs: [],
});
