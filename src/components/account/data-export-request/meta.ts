import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DataExportRequest",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "Download my data (KVKK / GDPR): pick the categories (with sizes, all by default) and the format (JSON, CSV, HTML archive), request, then follow it: requested, preparing (progress or the usual time), ready (download until a date, with a countdown), expired or failed (request again); earlier requests and a legal note. UI only: every action is a hook.",
  composedOf: ["Button", "Checkbox", "ChoicePicker", "Progress", "Alert", "LiveStatus", "Badge", "Countdown"],
  behaviors: ["motion engine", "injected clock (now)"],
});
