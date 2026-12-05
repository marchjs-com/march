import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TeamGrid",
  status: "experimental",
  category: "company",
  since: "0.4.0",
  summary: "The people of a company: team chips with counts and a search, a grid of cards (Avatar, name, role, team, city); a pressed card opens across its row with the bio, skills and links, Escape closes it; the cards glide as the filter changes.",
  composedOf: ["Avatar", "Chip", "SearchBox", "Button", "Badge"],
  behaviors: ["animateList", "motion engine (play)"],
});
