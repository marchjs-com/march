import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CaptureButton",
  status: "experimental",
  since: "0.3.0",
  summary: "The camera's shutter: photo, video toggle, tap-or-hold and burst modes, a progress ring, a disc that morphs to a square while recording, Space / Enter and hold from the keyboard.",
  category: "capture",
  composedOf: [],
  behaviors: ["swipe (press and hold)", "play (press squash)"],
  hubs: [],
});
