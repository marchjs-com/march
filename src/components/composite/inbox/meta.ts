import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Inbox",
  status: "experimental",
  category: "composite",
  since: "0.4.0",
  summary: "A messaging inbox for mail, DMs or support: a virtualized list of threads (sender, subject, snippet or live typing, unread weight and dot, star, pin, label chips, attachment and mention marks), search, views and labels with rolling counts as a sidebar or chips, multi-select with a bulk bar, swipe actions, rows dragged onto a label, and a thread pane (ChatThread + ChatComposer, quick replies, optimistic sends) beside the list or sliding over it; keyboard shortcuts.",
  composedOf: ["ListRow", "VirtualList", "Avatar", "AvatarGroup", "TypingIndicator", "CountRoll", "Chip", "IconButton", "Menu", "Checkbox", "SearchBox", "StatusDot", "Empty", "Skeleton", "ChatThread", "ChatComposer"],
  behaviors: ["motion engine (play: leave, enter, FLIP move, flash, read, star, bulk bar, panes)", "list-nav", "swipe", "drag (onto labels)", "observe size (layout)", "PresenceManager (typing, optional)"],
  hubs: [],
});
