import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FamilyTree",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "Generations top-down in a zoomable view: a person and their partners side by side, children below the couple, photo or initials with the years; choosing someone lights up their ancestors and descendants, branches fold with gliding cards, a person can be brought into view.",
  composedOf: ["ZoomPan", "Avatar", "Badge"],
  behaviors: ["motion engine", "tree keyboard model", "shared tree layout"],
});
