import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "WakeLockToggle",
  status: "experimental",
  category: "device",
  since: "0.4.0",
  summary: "\"Keep the screen on\" for a recipe, a map, a talk or a timer: a switch (Toggle) or a pressed icon button that holds a screen wake lock, asks again when the tab comes back (the browser drops it while hidden), says when the browser cannot or will not, and lets go when it is turned off or leaves the page.",
  composedOf: ["Toggle", "IconButton"],
});
