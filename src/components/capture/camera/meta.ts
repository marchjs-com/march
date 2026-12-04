import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Camera",
  status: "experimental",
  category: "capture",
  since: "0.3.0",
  summary: "A phone-style camera: photo, video, portrait, burst, timer, QR and document modes on a ModeDial; glass controls for flash, timer, grid, level and mirror; looks, zoom (pinch or pills), tap to focus and expose, a gallery thumbnail the shot flies into, a fanned burst stack and a 3D flip. Starts only on a press; Use demo when the camera is blocked; portrait, code and document AI as hooks.",
  composedOf: ["IconButton", "Button", "Chip", "CaptureButton", "CountdownOverlay", "ViewfinderGrid", "LevelIndicator", "FocusReticle", "ZoomControl", "ModeDial"],
  behaviors: ["march/capture (camera, tilt, demo, frame grab)", "march/capture/record (the one recorder)", "pinch (ZoomControl's pinchZoom on the drag behavior)", "motion engine (shutter, fly, flip, burst, flash)"],
  hubs: [],
});
