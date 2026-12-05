import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ThermostatDial",
  status: "experimental",
  category: "home",
  since: "0.4.0",
  summary: "A thermostat on the Gauge dial: the needle is the target (drag around, arrow keys, − / +), a short needle the room now, the arc between them orange while heating and blue while cooling; the target big in the middle, a status line and a heat / cool / auto / off switch.",
  composedOf: ["Gauge", "IconButton", "Segmented"],
  behaviors: ["drag track (angle)"],
});
