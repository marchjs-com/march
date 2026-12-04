import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "OfflineBand",
  status: "experimental",
  since: "0.4.0",
  summary: "A slim band that slides in when the connection drops and turns into a short \"back online\" before it leaves: queued changes, retry, top / bottom / inline, tones, own texts and motion, a polite live region.",
  category: "app",
  composedOf: ["Button", "StatusDot", "LiveStatus", "Portal"],
  behaviors: ["viewport manager", "layer stack", "motion engine"],
  hubs: [],
});
