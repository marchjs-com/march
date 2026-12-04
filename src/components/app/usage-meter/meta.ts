import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UsageMeter",
  status: "experimental",
  category: "app",
  since: "0.4.0",
  summary: "Quota meter: one or several resources as bars, rings or a stacked bar of parts; used / limit in bytes or counts, warn / danger tones past thresholds, what is left, a resets line and an upgrade button; values glide on the motion engine.",
  composedOf: ["Progress", "ProgressRing", "Badge", "Button", "StatusDot", "PanelHeader"],
  behaviors: [],
  hubs: [],
});
