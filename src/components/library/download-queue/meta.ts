import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DownloadQueue",
  status: "experimental",
  since: "0.3.0",
  category: "library",
  summary: "The offline library: running downloads with progress, speed and time left (pause, resume, cancel, retry), saved media with poster and size (open, remove), sort, a quota bar with a persisted badge or Make persistent, an empty state.",
  composedOf: ["TransferRow", "Progress", "Empty", "Badge", "Button", "Segmented"],
  behaviors: ["OfflineManager"],
  hubs: [],
});
