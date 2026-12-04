import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Pomodoro",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Focus / short break / long break cycle around a large ring that runs down, morphs its colour on a phase change and breathes in breaks: phase chips, start / pause / skip / reset, session dots, auto start, a task field, the day's focus total, Space / S keys and an onAlert hook for your sound.",
  composedOf: ["ProgressRing", "Segmented", "Button", "IconButton", "TextInput", "StatusDot", "LiveStatus"],
  behaviors: [],
  hubs: [],
});
