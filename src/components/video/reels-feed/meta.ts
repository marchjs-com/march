import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ReelsFeed",
  status: "experimental",
  since: "0.4.0",
  summary: "Vertical short-video feed: one reel per screen on scroll-snap, only the one in view plays, tap to pause with a glyph flash, double tap to like with a heart burst, one unmute for the whole feed, side actions, author row, clamped caption and a thin progress line.",
  category: "video",
  composedOf: ["LikeButton", "IconButton", "Button", "Avatar", "VerifiedMark", "FollowButton", "ClampText", "Progress"],
  behaviors: ["motion engine", "IntersectionObserver (whenVisible)", "scroll-snap"],
  hubs: [],
});
