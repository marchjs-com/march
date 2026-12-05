import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SpeedDial",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "A floating action button that fans out its actions with labels — up, down, start, end or on an arc — one after another on the motion engine, the + turning into ×; optional scrim, hover open, corner placement; a menu button with arrow keys, Escape and outside press to close.",
  composedOf: ["IconButton"],
  behaviors: ["dismiss", "roving-focus", "motion engine"],
});
