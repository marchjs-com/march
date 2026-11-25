import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FilterStrip",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "Look picker: live thumbnails of your photo through each march/image look (drawn lazily when visible), hover / focus preview, roving-focus listbox, a gliding selection ring, strength slider.",
  composedOf: ["AdjustSlider"],
  behaviors: ["roving()", "slidingIndicator", "whenVisible", "observeSize", "play", "march/image render"],
  hubs: [],
});
