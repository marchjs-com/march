import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FlashReport",
  status: "experimental",
  category: "library",
  since: "0.3.0",
  summary: "Photosensitivity check (WCAG 2.3.1 / 2.3.2) for a video or a canvas animation: a risk strip that fills while the analysis sweeps, peak flashes per second, a live meter while playing, and a warning gate before a risky clip plays (play anyway / safe version: slower, lower contrast).",
  composedOf: ["Alert", "Badge", "Button", "Progress"],
  behaviors: ["march/media-tools/flash", "motion engine (play, onFrame)", "whenVisible"],
  hubs: [],
});
