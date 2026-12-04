import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TagInput",
  status: "experimental",
  since: "0.4.0",
  category: "entry",
  summary: "Free tags in one field: suggestions and async search (Combobox), delimiters and paste split, colour per tag, max, duplicates, validate, drag and keyboard reorder, animated.",
  composedOf: ["Combobox", "Chip", "TextInput"],
  behaviors: ["drag", "roving-focus", "motion engine"],
  hubs: [],
});
