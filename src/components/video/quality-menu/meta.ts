import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "QualityMenu",
  status: "experimental",
  since: "0.4.0",
  summary: "The quality picker of a video player: a gear button opens a menu of the sources (HD / 4K tags) and \"Auto (720p)\" that follows the network (pickQuality: fits ~80 % of the downlink, lowest on Save-Data / 2g); with a player a choice keeps the time and play state.",
  category: "video",
  composedOf: ["Menu", "IconButton", "Badge"],
  behaviors: ["device network"],
  hubs: [],
});
