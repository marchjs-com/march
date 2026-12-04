import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LiveCursors",
  status: "experimental",
  category: "social",
  since: "0.4.0",
  summary: "Other people's cursors over any container: an arrow or a text caret in each person's colour with a name tag, selections, click ripples and cursor chat; positions from any channel glide on one spring (transform only), idle cursors fade; trackCursor() sends yours.",
  composedOf: [],
  behaviors: ["motion engine (onFrame spring glide, play: enter, leave, ripple, caret blink)", "observe size", "announcer (joins, leaves, chat)"],
  hubs: [],
});
