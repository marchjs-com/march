import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DeviceCompass",
  status: "experimental",
  category: "device",
  since: "0.4.0",
  summary: "The Compass dial driven by where the device points: the motion sensors' compass heading (a readable fallback where the page or browser does not allow them), or a stand-in you turn by dragging around the dial or with the arrow keys; with a bearing it guides you (\"Turn 40° right\", then \"On course\" with a short buzz).",
  composedOf: ["Compass", "Button"],
  behaviors: ["march/capture deviceTilt", "march/behaviors/drag (pointerDrag)", "march/behaviors/haptic", "motion engine (onFrame)"],
});
