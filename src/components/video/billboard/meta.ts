import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Billboard",
  status: "experimental",
  since: "0.4.0",
  summary: "The browse hero: cover with a Ken Burns zoom, title logo or display name, three-line synopsis, Play and glass More info; the muted trailer starts once visible, the synopsis fades while it plays, the cover cross-fades back at the end with a replay button; age rating on a soft bar.",
  category: "video",
  composedOf: ["Picture", "Overlay", "Button", "IconButton", "AgeBadge", "ClampText"],
  behaviors: ["motion engine"],
  hubs: [],
});
