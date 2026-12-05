import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SceneTiles",
  status: "experimental",
  category: "home",
  since: "0.4.0",
  summary: "One-press scenes as tiles: each a toggle with its icon (IconTile) in its colour, a name and a line; pressing runs onActivate (Spinner while busy, a shake on failure) and the tile fills with its colour from the press point; one scene at a time or several; arrow keys move between tiles.",
  composedOf: ["IconTile", "Spinner"],
  behaviors: ["roving focus", "motion engine (play)"],
});
