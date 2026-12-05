import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PressKit",
  status: "experimental",
  category: "company",
  since: "0.4.0",
  summary: "A press kit page: logos on their backgrounds with a download per format, brand colours with copyable codes, typefaces drawn in themselves, the boilerplate in a short and a long version with a copy button, key facts, photos with credits, the press contact and one download-everything button; sections rise in as they come into view.",
  composedOf: ["Button", "CopyButton", "Swatch", "KeyValue", "Picture", "Segmented", "Avatar"],
  behaviors: ["whenVisible + motion engine (play)"],
});
