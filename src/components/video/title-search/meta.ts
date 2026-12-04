import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TitleSearch",
  status: "experimental",
  since: "0.4.0",
  summary: "Search for a streaming catalogue: a SearchBox, \"Top searches\" chips while empty, genre chips, a live grid of TitleCards that animate in, out and into place (FLIP), fuzzy ranking with Turkish folding or a debounced remote search that aborts the older request, an Empty state and a polite result count.",
  category: "video",
  composedOf: ["SearchBox", "Chip", "TitleCard", "Empty", "LiveStatus", "Skeleton"],
  behaviors: ["fuzzy rank", "motion engine"],
  hubs: [],
});
