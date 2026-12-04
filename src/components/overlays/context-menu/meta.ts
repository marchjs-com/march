import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ContextMenu",
  status: "experimental",
  frozen: "2026-11-20",
  category: "overlays",
  entry: "march/context-menu",
  since: "0.1.0",
  summary: "Right-click / long-press / Shift+F10 menu anchored to the pointer: the same items, actions and keyboard as Menu, chosen per target; a hold lifts the item over a dimmed page with a haptic.",
  composedOf: ["Menu"],
  behaviors: ["positioning", "roving focus", "swipe", "haptic", "motion engine"],
  hubs: [],
});
