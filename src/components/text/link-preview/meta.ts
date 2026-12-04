import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LinkPreview",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "A link unfurled into a card (site, title, description, image): data given or from your unfurl hook, nothing fetched by default; skeleton while loading, http(s) only, card / row / compact, optional remove button.",
  composedOf: ["Picture", "Skeleton", "IconButton"],
  behaviors: ["unfurl hook", "safe link"],
});
