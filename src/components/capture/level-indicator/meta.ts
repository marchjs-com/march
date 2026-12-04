import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LevelIndicator",
  status: "experimental",
  since: "0.3.0",
  summary: "A horizon line over a viewfinder that turns with the roll, snaps and glows in the accent within a tolerance, an optional pitch dot; source=\"device\" reads the motion sensors itself.",
  category: "capture",
  composedOf: ["Button"],
  behaviors: ["march/capture deviceTilt", "play (glow)"],
  hubs: [],
});
