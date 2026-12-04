import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CodecSupport",
  status: "experimental",
  since: "0.3.0",
  summary: "Codec capability matrix of this device: play, decode, encode and record per codec, hardware marked, the best codec ribbon, video / audio filter and a copyable report.",
  category: "library",
  composedOf: ["StatusDot", "Badge", "ChoicePicker", "CopyButton", "IconButton"],
  behaviors: ["codec probe (march/media-tools/codecs)"],
  hubs: [],
});
