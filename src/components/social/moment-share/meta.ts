import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MomentShare",
  status: "experimental",
  since: "0.3.0",
  summary: "Share \"this moment\" of a track or video: the time in big digits, \"Start at 1:23\", a time field, the #t= link with Copy, the system share sheet and a QR slot; seekToMoment() opens a shared link at its moment.",
  category: "social",
  composedOf: ["Button", "CopyButton", "Popover", "Toggle", "TextInput"],
  behaviors: ["motion engine"],
  hubs: [],
});
