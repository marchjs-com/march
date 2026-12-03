import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VideoFx",
  status: "experimental",
  since: "0.3.0",
  summary: "A video, camera or any frame source with a live GPU filter chain (march/vfx): before / after split, a photosensitivity guard that warns and softens flashing filters (WCAG 2.3.1), quality that follows the device, off-screen stop, frame rate badge. Composes with VideoPlayer through its video element.",
  category: "studio",
  composedOf: ["BeforeAfter", "Alert", "IconButton"],
  behaviors: ["march/vfx videoFx (WebGL2 on the motion clock)", "march/vfx/analysis flashGuard", "motion engine (play)"],
  hubs: [],
});
