import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Comment",
  status: "experimental",
  category: "social",
  since: "0.4.0",
  summary: "One comment: avatar in the author's colour, name with verified mark and role, relative time, body with @mentions, edited mark, reaction chips with rolling counts and a reaction picker, Reply and a ⋯ menu; pending, failed (Retry) and a one-time highlight.",
  composedOf: ["Avatar", "VerifiedMark", "CountRoll", "ReactionPicker", "Chip", "Button", "IconButton", "Menu", "Popover", "Badge"],
  behaviors: ["motion engine (play: enter, reaction pop, highlight)"],
  hubs: [],
});
