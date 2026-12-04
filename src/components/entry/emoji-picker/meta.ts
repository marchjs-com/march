import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "EmojiPicker",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "The full emoji keyboard: search in English and Turkish, categories that follow the scroll, skin tones, recently used, arrow-key grid; the Unicode dataset loads lazily, categories draw as they near the view.",
  composedOf: ["SearchBox", "IconButton", "Spinner", "Empty", "SectionLabel"],
  behaviors: ["list-nav", "roving focus", "motion engine", "search hub", "storage"],
  hubs: [],
});
