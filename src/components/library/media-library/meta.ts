import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MediaLibrary",
  status: "experimental",
  category: "library",
  since: "0.3.0",
  summary: "The media library every editor shares: images, videos and sounds in a virtual grid, list or masonry wall; folders (drag media onto them), tags, live search, sort, a details pane that plays the media, a duplicates finder, drop / paste / button import with progress, delete with Undo; openMediaPicker() shows it in a dialog.",
  composedOf: ["SearchBox", "Segmented", "Menu", "Button", "IconButton", "Toolbar", "TreeView", "Chip", "VirtualList", "Badge", "Media", "TextInput", "Empty", "Progress", "Spinner", "OverflowText", "Dialog", "Toast"],
  behaviors: ["dropzone", "drag", "list-nav"],
  hubs: [],
});
