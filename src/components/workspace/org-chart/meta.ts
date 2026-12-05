import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "OrgChart",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "A people tree (photo, name, title, team, report count) top-down or left to right in a zoomable view: subtrees collapse and expand with gliding nodes, search brings people into view, the selected person's chain of managers lights up, drag a photo (or Ctrl+X, Enter) to change someone's manager.",
  composedOf: ["ZoomPan", "Avatar", "Badge", "Button", "SearchBox"],
  behaviors: ["drag", "motion engine", "tree keyboard model", "shared tree layout"],
});
