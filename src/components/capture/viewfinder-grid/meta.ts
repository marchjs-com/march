import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ViewfinderGrid",
  status: "experimental",
  since: "0.3.0",
  summary: "Composition guides over a viewfinder: thirds, golden ratio, centred square, crosshair or diagonals; 1 px SVG lines at any size that fade between kinds.",
  category: "capture",
  composedOf: [],
  behaviors: ["observeSize", "play (fade)"],
  hubs: [],
});
