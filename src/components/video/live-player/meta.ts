import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LivePlayer",
  status: "experimental",
  since: "0.4.0",
  summary: "The player of a live stream: VideoPlayer with a LIVE badge pulsing at the live edge, a Go live button once you fell behind, the viewer count rolling (CountRoll) and the live chat beside it (ChatThread + ChatComposer, under it on a narrow box) that a bar button shows and hides; behind / live again is announced.",
  category: "video",
  composedOf: ["VideoPlayer", "Badge", "CountRoll", "Button", "IconButton", "ChatThread", "ChatComposer", "LiveStatus"],
  behaviors: ["VideoPlayer gestures and keys", "motion engine (CountRoll, Badge pulse)"],
  hubs: [],
});
