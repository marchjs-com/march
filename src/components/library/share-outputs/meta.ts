import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ShareOutputs",
  status: "experimental",
  category: "library",
  since: "0.3.0",
  summary: "One picture or video → every share size at once: live crop tiles (story, posts, covers, video, sending) with safe-area overlays, a draggable focal point all crops follow, cover / contain / blur-fill, one Create all with a ring per output, then download, share (Web Share files) or save to the media library.",
  composedOf: ["Card", "Button", "IconButton", "ChoicePicker", "ProgressRing", "Badge", "Media"],
  behaviors: ["drag (focal point)", "roving focus (tiles)", "canvas + MediaRecorder rendering (march/media-lib/share)", "Web Share level 2 / download"],
  hubs: [],
});
