import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TrackPanel",
  status: "experimental",
  since: "0.4.0",
  summary: "The audio and subtitles panel of a streaming player: audio languages (AD, original, commentary tags) and subtitles (Off, SDH, forced) in two columns, a caption style section (size, text colour, background) with a live sample; remembered and written as CSS variables for the caption overlay.",
  category: "video",
  composedOf: ["OptionList", "Segmented", "Swatch", "SectionLabel", "Badge"],
  behaviors: ["roving focus", "storage", "motion engine"],
  hubs: [],
});
