import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SeatPicker",
  status: "experimental",
  category: "location",
  since: "0.4.0",
  summary: "Seat and table picker for halls, concerts, theatres and restaurants: price zones, live availability, max / together / no-gap rules, zoom, pan, pinch, minimap, tooltip, legend and a summary with the total.",
  composedOf: ["IconButton", "Toolbar", "Chip"],
  behaviors: ["drag"],
  hubs: [],
});
