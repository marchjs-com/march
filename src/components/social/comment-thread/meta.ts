import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CommentThread",
  status: "experimental",
  category: "social",
  since: "0.4.0",
  summary: "A discussion from Comment: nested replies on a guide line, pinned first, resolved threads folded, long reply lists folded, oldest / newest / top sort, a rolling count and a composer with @mention chips; optimistic sends, reactions, pins and resolves with rollback; new comments slide in and flash.",
  composedOf: ["Comment", "Avatar", "CountRoll", "Button", "Chip", "Badge", "Textarea", "Segmented", "Empty"],
  behaviors: ["motion engine (play: enter, leave kept until done)", "announcer (new comments)"],
  hubs: [],
});
