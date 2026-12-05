import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PipButton",
  status: "experimental",
  category: "device",
  since: "0.4.0",
  summary: "Picture in picture for a video: it keeps playing in a small floating window while people use other tabs or apps; the button follows the real state (the window's own close, another video taking over), uses Safari's presentation mode where only that exists, and is disabled or hidden where the browser, the page or the video does not allow it.",
  composedOf: ["IconButton"],
});
