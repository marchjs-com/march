import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DropZone",
  status: "experimental",
  category: "files",
  since: "0.4.0",
  summary: "One place that takes whatever people bring: files dropped or picked with Browse, files and screenshots pasted with Ctrl / ⌘ + V, text and links dropped or pasted (their own hooks); `page` turns the whole window into the target with a veil while files are dragged over it; wrong types and too-big files are refused with a reason, what was taken is said in words with a pop, a refusal shakes.",
  composedOf: ["Button", "Portal"],
  behaviors: ["march/behaviors/dropzone", "motion engine (play)"],
});
