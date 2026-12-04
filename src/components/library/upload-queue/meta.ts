import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UploadQueue",
  status: "experimental",
  since: "0.3.0",
  summary: "The upload queue on screen: a summary (3 of 5 · 42 MB/s · 0:12 left) with pause / resume / cancel all and clear finished, a TransferRow per file; a list, a compact list or a floating tray that folds into a progress ring. Follows the upload manager or any task list.",
  category: "library",
  composedOf: ["TransferRow", "IconButton", "Progress", "ProgressRing"],
  behaviors: [],
  hubs: [],
});
