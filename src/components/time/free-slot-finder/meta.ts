import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FreeSlotFinder",
  category: "time",
  status: "experimental",
  since: "0.4.0",
  summary: "When can everyone meet: attendees' busy times and working hours (in their own time zones) on one timeline, a meeting length switch, ranked common free times as chips and the picked one as a band over every row.",
  composedOf: ["Segmented", "AvatarGroup", "Avatar", "TimeRuler", "Chip", "LiveStatus"],
  behaviors: ["date", "roving-focus", "motion engine"],
  hubs: [],
});
