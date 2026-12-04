import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "OfflineButton",
  status: "experimental",
  since: "0.3.0",
  category: "library",
  summary: "Download-for-offline toggle for any media URL: a progress ring fills around the icon (press to pause or resume), a drawn check when saved; long press or right click for remove / retry; runs on the OfflineManager.",
  composedOf: ["IconButton", "Button", "ProgressRing", "CheckMark", "Menu"],
  behaviors: ["swipe (long press)", "OfflineManager", "announcer"],
  hubs: [],
});
