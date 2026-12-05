import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "WeekPicker",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Pick a whole week (\"2026-W24\", ISO 8601 with a Monday start): a field showing \"Week 24 · 8–14 Jun\" opens a Calendar whose rows light up and are picked as weeks, with a week-number column; first day from the locale or a prop, min / max weeks, the current week marked; inline too.",
  composedOf: ["Calendar", "Popover"],
  behaviors: ["Calendar keys (dayGridKey)"],
});
