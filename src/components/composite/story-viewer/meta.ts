import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "StoryViewer",
  status: "experimental",
  frozen: "2026-12-04",
  category: "composite",
  since: "0.1.0",
  summary: "Full-screen stories: StoryProgress bars, tap back / forward (RTL mirrored), hold to pause, swipe for the next person, drag down to close, reply field and LikeButton; video stories run for their own length and pause with the viewer.",
  composedOf: ["Dialog", "Avatar", "StoryProgress", "LikeButton", "IconButton", "ListRow", "Picture", "TextInput"],
  behaviors: ["motion engine", "Dialog (focus trap, Esc, scroll lock)", "swipe"],
});
