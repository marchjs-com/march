import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SkipButton",
  status: "experimental",
  since: "0.4.0",
  summary: "The \"Skip intro / recap / credits\" pill of a streaming player: shown while the time is inside a range from the data, a fill for the time left, a press seeks to the range's end; slides in on the motion engine.",
  category: "video",
  composedOf: ["Button"],
  behaviors: ["motion engine"],
  hubs: [],
});
