import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UpdatePrompt",
  status: "experimental",
  since: "0.4.0",
  summary: "\"A new version is ready\" over march/sw: a floating card or an edge band with Reload and Later (snooze), the version, a what's-new list and progress while it installs; drivable without a service worker, never reloads on its own.",
  category: "app",
  composedOf: ["Button", "Progress", "Disclosure", "LiveStatus", "Portal"],
  behaviors: ["service worker", "layer stack", "motion engine"],
  hubs: [],
});
