import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TimeDisplay",
  status: "experimental",
  since: "0.3.0",
  summary: "The clock of a player: elapsed, remaining, both or \"elapsed / total\", a tap switches the mode; hours when needed, tabular numerals, a LIVE badge for live streams, own format. Reads a MediaPlayer or time / duration values.",
  category: "player",
  composedOf: ["Button", "Badge"],
  behaviors: [],
  hubs: [],
});
