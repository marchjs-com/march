import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ScreenRecorder",
  status: "experimental",
  category: "capture",
  since: "0.3.0",
  summary: "Record the screen with your camera in a bubble and your voice: pick screen, screen + camera or camera, the microphone (with a level), the bubble's corner and shape; Start asks for the screen only then, counts 3-2-1 and records the mixed picture; a glass bar with time, pause, mute, move the bubble and Stop; then play back with Download, Save, Edit and Record again. Use demo when sharing is blocked.",
  composedOf: ["Segmented", "Toggle", "Button", "IconButton", "CountdownOverlay", "Media", "LevelMeter"],
  behaviors: ["march/capture (screen, camera, microphone, demo)", "march/capture/compose (the mixed picture)", "march/capture/record (the one recorder)", "motion engine (pop-ins)"],
  hubs: [],
});
