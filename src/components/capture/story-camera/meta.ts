import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "StoryCamera",
  status: "experimental",
  category: "capture",
  since: "0.3.0",
  summary: "Full-screen 9:16 story camera: tap for a photo, hold for a video in clips (undo, ticks on the ring), slide up or pinch to zoom, swipe for filters that wipe in under the finger, music sheet, flip, flash, hands-free timer, review with Retake / Save / Edit.",
  composedOf: ["OverlayScope", "CaptureButton", "CountdownOverlay", "ZoomControl", "ModeDial", "FocusReticle", "IconButton", "Button", "Chip", "Drawer", "ListRow", "Picture"],
  behaviors: ["motion engine", "swipe", "march/capture (camera, demo, grabFrame)", "march/capture/record", "march/motion/text (pop)"],
});
