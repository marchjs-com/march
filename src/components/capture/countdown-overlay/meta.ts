import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CountdownOverlay",
  status: "experimental",
  since: "0.3.0",
  summary: "Big animated countdown numbers over a viewfinder (self-timer, photo booth, starting soon): pop / fade / flip or your own text animation, a draining tick ring, a flash at 0; countdown() helper.",
  category: "capture",
  composedOf: [],
  behaviors: ["play (numbers, ticks, flash)"],
  hubs: [],
});
