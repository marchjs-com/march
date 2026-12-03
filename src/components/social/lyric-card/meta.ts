import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LyricCard",
  status: "experimental",
  since: "0.3.0",
  summary: "A shareable lyric or quote card in the cover's colors: square, story or wide, title and artist with the cover, a big quote mark, gradient and grain; the same card drawn on a canvas as an image (toImage), with Download and Share.",
  category: "social",
  composedOf: ["Button", "Picture"],
  behaviors: ["motion engine"],
  hubs: [],
});
