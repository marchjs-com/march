import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FullscreenButton",
  status: "experimental",
  category: "device",
  since: "0.4.0",
  summary: "One button for full screen and back, for any element (a player, a map, a deck, a board) or the whole page: it follows the real state (Escape, F11, the system's controls), uses the prefixed API where only that exists and a video's own full screen on iPhone, and is disabled or hidden where full screen is not available.",
  composedOf: ["IconButton"],
});
