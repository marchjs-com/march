import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "RelativeTime",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "\"3 min ago\" / \"in 2 hours\" in a <time datetime> that keeps itself true: one shared clock for every instance (every second under a minute, every minute under an hour…), paused while the tab is hidden; Intl numeric auto / always, long / short / narrow; an absolute date past a threshold, the full date as a title or Tooltip, a rolling number, an injectable now.",
  composedOf: ["CountRoll", "Tooltip"],
  behaviors: ["one shared clock (scheduler.ts)", "motion engine (CountRoll)"],
});
