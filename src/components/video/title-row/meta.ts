import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TitleRow",
  status: "experimental",
  since: "0.4.0",
  summary: "A titled browse row of TitleCards: cards per view from the width, a peek of the next, previous / next paging by a full view (scroll-snap), page dashes at the top end, Explore all, skeletons while loading, staggered entrance, roving arrows.",
  category: "video",
  composedOf: ["TitleCard", "IconButton", "PageDots", "Button", "Skeleton"],
  behaviors: ["motion engine", "roving focus"],
  hubs: [],
});
