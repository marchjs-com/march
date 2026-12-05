import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LeagueTable",
  status: "experimental",
  category: "sports",
  since: "0.4.0",
  summary: "League standings from results: points (3 / 1 / 0 or your own), goal difference, the last five as W D L marks, rank-change arrows, coloured zones with a legend, a marked team; rows glide to their new places when results change; detail columns fold away on a narrow screen.",
  composedOf: ["Avatar", "Badge"],
  behaviors: ["animateList (FLIP)"],
});
