import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TournamentBracket",
  status: "experimental",
  category: "sports",
  since: "0.4.0",
  summary: "A knockout bracket: rounds as columns, match cards with crests, names and scores (winner bold, loser faded, live marked), lines joining each pair to the next match; pointing at a team lights its road; bracketFrom(teams) seeds an empty single elimination with byes; a newly decided slot pops in.",
  composedOf: ["Avatar", "Badge"],
  behaviors: ["motion engine (play)"],
});
