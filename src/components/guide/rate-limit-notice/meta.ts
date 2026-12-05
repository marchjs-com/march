import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "RateLimitNotice",
  status: "experimental",
  category: "guide",
  since: "0.4.0",
  summary: "\"Too many attempts. Try again in 0:42\": counts down from retryAfter (seconds or a Date) or a rate quota on an injected clock, with a ring or a bar that runs down; the guarded action inside is disabled and described by it until then; clears itself with onReady and a polite announcement; inline or banner, tones.",
  composedOf: ["Alert", "Progress", "ProgressRing", "LiveStatus"],
  behaviors: ["motion engine", "pairs with march/managers/rate (quota)"],
});
