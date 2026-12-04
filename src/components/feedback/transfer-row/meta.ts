import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TransferRow",
  status: "experimental",
  since: "0.3.0",
  summary: "One upload or download: thumbnail or kind icon, name, progress bar, bytes · speed · time left, state badge, pause / resume / cancel / retry / remove, and a check that pops when it is done.",
  category: "feedback",
  composedOf: ["Progress", "IconButton", "Badge", "CheckMark", "OverflowText"],
  behaviors: [],
  hubs: [],
});
