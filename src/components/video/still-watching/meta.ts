import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "StillWatching",
  status: "experimental",
  since: "0.4.0",
  summary: "The \"Are you still watching …?\" prompt that covers the player: pauses it, a blurred still behind, focus on Continue, Continue / Exit; fades in on the motion engine.",
  category: "video",
  composedOf: ["Picture", "Button"],
  behaviors: ["motion engine"],
  hubs: [],
});
