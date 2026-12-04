import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PhotoBooth",
  status: "experimental",
  category: "capture",
  since: "0.3.0",
  summary: "Event photo booth: one press takes 1–6 photos with a countdown, ring, flash and pose prompts; each flies into a strip / grid / polaroid print with a frame theme, caption and filter that develops like an instant photo, then Retake, Download, Share.",
  composedOf: ["CaptureButton", "CountdownOverlay", "Button", "ChoicePicker"],
  behaviors: ["motion engine", "march/capture (camera, demo source, drawFrame)"],
});
