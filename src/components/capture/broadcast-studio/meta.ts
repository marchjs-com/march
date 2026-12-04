import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BroadcastStudio",
  status: "experimental",
  category: "capture",
  since: "0.3.0",
  summary: "A live production desk: cameras, a shared screen and WebRTC guests arranged by scenes (solo, picture-in-picture, grid, a keyed virtual set), Preview and Program monitors with live scene thumbnails, Take with a cut, a fade or any march/vfx transition, a lower third that slides in, logo and ticker, per-source meters and mutes, a teleprompter, recording, a replay buffer and Go live to several destinations through your own streaming hook. Use demo draws every source.",
  composedOf: ["Tabs", "Button", "IconButton", "Segmented", "Toggle", "TextInput", "LevelMeter", "Badge", "StatusDot", "Teleprompter"],
  behaviors: ["march/capture (camera, screen, demo)", "march/capture/compose (scenes, overlays, vfx transitions and keyer)", "march/capture/record (recorder, replay buffer)", "march/capture/peer (guests over WebRTC)", "motion engine (essential frame clock for the monitors)"],
  hubs: [],
});
