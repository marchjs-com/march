import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AvailabilityGrid",
  category: "time",
  status: "experimental",
  since: "0.4.0",
  summary: "Days × time slots: paint your free times by dragging (keyboard too), see a group's heat map with who is free and the best slots glowing, or book a slot with capacity; Intl dates, time-zone aware.",
  composedOf: ["AvatarGroup", "LiveStatus"],
  behaviors: ["date", "drag", "list-nav", "motion engine"],
  hubs: [],
});
