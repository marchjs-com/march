import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MediaBins",
  status: "experimental",
  category: "video",
  since: "0.4.0",
  summary: "Project / bins panel of a video editor: bins tree with smart collections, typo-tolerant search, grid cards with hover scrub or list rows, color labels, inline rename and metadata, drag to move or to a timeline, OS file drop.",
  composedOf: ["TreeView", "Toolbar", "SearchBox", "Segmented", "IconButton", "Button", "Menu", "Swatch", "Badge", "OverflowText", "VirtualList", "TextInput", "ChoicePicker", "Empty", "Dialog"],
  behaviors: ["drag (draggable, dragGhost)", "roving-focus", "dropzone", "motion (play)"],
  hubs: [],
  // professional editing (heavy, for editors only): kept out of the march/video barrel, its own CDN entry
  barrel: false,
});
