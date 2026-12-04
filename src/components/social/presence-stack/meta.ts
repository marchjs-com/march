import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PresenceStack",
  status: "experimental",
  category: "social",
  since: "0.4.0",
  summary: "Who is here: overlapping avatars in each person's colour with an online / idle / away ring and dot, a typing bubble and a viewing / editing tag; +N opens everyone grouped by state with Follow; joins pop in, leaves shrink out, state rings cross-fade; from props or a PresenceManager.",
  composedOf: ["Avatar", "StatusDot", "TypingIndicator", "Popover", "Button"],
  behaviors: ["motion engine (play: enter, leave kept until done, ring change)", "roving focus", "announcer (joins, leaves)", "PresenceManager (optional)"],
  hubs: [],
});
