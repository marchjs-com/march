import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "StageTimer",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "A presenter's timer: counts a duration down (or up with laps), turns warning and danger colors at set limits, counts overtime up and pulses; start / pause / reset / +1 min, keys Space / R / L.",
  composedOf: ["Button"],
  behaviors: [],
  hubs: [],
});
