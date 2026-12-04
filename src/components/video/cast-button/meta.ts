import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CastButton",
  status: "experimental",
  since: "0.4.0",
  summary: "Cast / AirPlay button drawn only where the browser can send the video to another screen (Remote Playback API or Safari AirPlay); pressed while connected, dimmed while connecting.",
  category: "video",
  composedOf: ["IconButton"],
  behaviors: [],
  hubs: [],
});
