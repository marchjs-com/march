import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BufferingVeil",
  status: "experimental",
  since: "0.4.0",
  summary: "Full-cover buffering indicator: shows only after the player has waited longer than a delay, dims the picture and draws liquid HADİ-colour blobs that orbit and merge (or a ring / pulse), every loop on the motion engine; still under reduced motion.",
  category: "video",
  composedOf: ["Spinner"],
  behaviors: ["motion engine"],
  hubs: [],
});
