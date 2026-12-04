import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "NotificationCenter",
  status: "experimental",
  category: "social",
  since: "0.4.0",
  summary: "In-app notification center: a bell that swings with a rolling unread badge opens a popover (a bottom sheet on phones) or sits inline; filter tabs, day groups, threads stacked under their newest item, unread tint and dot, hover tools and swipe (read, archive, mute, snooze), inline actions, infinite loading, an empty state and a preferences pane per kind and channel with quiet hours; optimistic with rollback; NotificationManager source.",
  composedOf: ["IconButton", "Button", "Badge", "CountRoll", "Avatar", "AvatarGroup", "Popover", "Drawer", "Tabs", "Skeleton", "Empty", "Toggle", "TimeInput"],
  behaviors: ["motion engine (play: enter, leave kept until done, FLIP move, bell swing, badge pop, dot, pane)", "swipe", "roving focus", "announcer (new items, throttled)", "NotificationManager (optional)"],
  hubs: [],
});
