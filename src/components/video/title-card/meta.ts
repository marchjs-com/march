import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TitleCard",
  status: "experimental",
  since: "0.4.0",
  summary: "A streaming title card: cover (16:9 or a 2:3 poster), watched bar, top-10 numeral; on hover intent or keyboard focus it grows inward on the motion engine, plays the silent preview and reveals Play / Add / Like / More info with rating, run time, quality, match and genres.",
  category: "video",
  composedOf: ["Picture", "Overlay", "Progress", "IconButton", "LikeButton", "AgeBadge"],
  behaviors: ["motion engine"],
  hubs: [],
});
