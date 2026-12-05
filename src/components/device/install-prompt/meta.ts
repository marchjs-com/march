import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "InstallPrompt",
  status: "experimental",
  category: "device",
  since: "0.4.0",
  summary: "\"Install this app\" at the right moment: the browser's install event is caught and held back, and a card, a band or a single button offers it with the app's icon, name, a line and its benefits; Install opens the browser's dialog; Safari on iPhone and iPad gets the two steps (Share, Add to Home Screen) instead; nothing once installed; \"Not now\" is remembered for some days; it rises in on the motion engine.",
  composedOf: ["Button", "IconButton", "Picture"],
  behaviors: ["march/managers/storage", "motion engine (play)"],
});
