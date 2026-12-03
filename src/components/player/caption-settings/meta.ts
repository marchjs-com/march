import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CaptionSettings",
  status: "experimental",
  since: "0.3.0",
  summary: "The viewer's caption look (font, size, text and box color, box opacity, edge, position) with a live preview; saved per key (march/captions/style) and shared at once with every CaptionOverlay and VideoPlayer of the page.",
  category: "player",
  composedOf: ["ChoicePicker", "Segmented", "Slider", "Swatch", "Button"],
  behaviors: ["managers/storage (persisted, via march/captions/style)"],
  hubs: [],
});
