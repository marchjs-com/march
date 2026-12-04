import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MapView",
  status: "experimental",
  category: "location",
  since: "0.4.0",
  summary: "Slippy map on Web Mercator: tiles from your URL template or your own canvas drawing (a calm grid without them), markers as buttons with roving focus, clusters that split and merge, heat, routes that draw themselves, shapes and draw tools; drag with inertia, pinch, wheel and keys; flyTo / fitBounds on the motion engine.",
  composedOf: ["IconButton"],
  behaviors: ["drag", "roving-focus", "motion engine", "AnnouncerManager", "LocationManager", "observeSize"],
  hubs: [],
});
