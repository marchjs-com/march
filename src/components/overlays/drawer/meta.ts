import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Drawer",
  status: "experimental",
  frozen: "2026-11-20",
  category: "overlays",
  since: "0.1.0",
  summary: "Sheet from start / end / top / bottom (RTL-aware): drag to close, snap points, peek, scrim that follows the drag, keyboard snap stepping, modal or non-modal; motion-engine animation.",
  composedOf: ["Portal", "Dialog"],
  behaviors: ["dialog frame", "motion engine", "swipe", "haptic"],
  hubs: ["d"],
});
