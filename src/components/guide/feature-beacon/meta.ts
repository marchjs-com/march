import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FeatureBeacon",
  status: "experimental",
  category: "guide",
  since: "0.4.0",
  summary: "A pulsing dot on a corner of something new (it wraps the child or hangs on a selector / element) that opens a Popover tip: media, a New badge, title, text, Got it and an optional Learn more hook; the dot goes once seen, remembered per id by the storage manager or yours with seen / onSeen; the pulse loops on the motion engine and stays still under reduced motion.",
  composedOf: ["Popover", "IconButton", "Button", "Badge", "StatusDot", "Portal"],
  behaviors: ["march/managers/storage", "motion engine (endless loop)"],
});
