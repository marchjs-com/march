import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "GhostText",
  status: "experimental",
  category: "app",
  since: "0.4.0",
  summary: "A faint completion after the caret of a text field from your suggest hook: Tab or → takes it, Ctrl+→ one word, Escape drops it; a behaviour for any input / textarea and a ghost prop for TextInput and Textarea.",
  composedOf: ["LiveStatus"],
  behaviors: [],
  hubs: [],
});
