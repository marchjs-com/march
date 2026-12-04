import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UpNext",
  status: "experimental",
  since: "0.4.0",
  summary: "The next-episode card during the credits: glass card with a thumbnail and play glyph, title, Play now / Cancel and a countdown bar on the motion engine that plays the next item at 0; hover or focus holds it, Esc cancels.",
  category: "video",
  composedOf: ["Card", "Picture", "Progress", "Button", "LiveStatus"],
  behaviors: ["motion engine"],
  hubs: [],
});
