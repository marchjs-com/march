import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FollowChip",
  status: "experimental",
  since: "0.3.0",
  summary: "The \"back to now\" chip of a view that follows a playing time (lyrics, a transcript): shows after the reader scrolls away, points up or down to now, brings the view back; scrollFollower() is the follow logic (engine glide, paused by the reader's scroll).",
  category: "player",
  composedOf: ["Chip"],
  behaviors: ["motion engine (track, measure, play)"],
  hubs: [],
});
