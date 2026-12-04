import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MediaInspector",
  status: "experimental",
  category: "library",
  since: "0.3.0",
  summary: "Live stats of a video / audio element or a MediaPlayer: codec chip, resolution, frame rate, estimated bitrate, dropped frames, buffer ahead and buffered ranges, network and ready state, stalls, audio latency; rolling numbers, live graphs, Copy as JSON; a panel, a translucent overlay toggled by Shift+I, or a Debugger section (mediaPanel).",
  composedOf: ["StatTile", "Sparkline", "Badge", "CountRoll", "CopyButton", "IconButton"],
  behaviors: ["sampling on the motion clock (mediaStats)", "hotkey (Shift+I)", "copy as JSON"],
  hubs: [],
});
