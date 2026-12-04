import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SizeTarget",
  status: "experimental",
  since: "0.3.0",
  summary: "Compress a photo, video or sound to a size: target presets or your own size, a gauge of the file against the target, live progress, before / after for images, download and save to library.",
  category: "library",
  composedOf: ["FileUpload", "ChoicePicker", "NumberInput", "Button", "ProgressRing", "BeforeAfter", "Picture", "Card", "Badge"],
  behaviors: ["compress (march/media-tools/compress)"],
  hubs: [],
});
