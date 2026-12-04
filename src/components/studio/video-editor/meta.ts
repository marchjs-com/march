import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VideoEditor",
  status: "experimental",
  since: "0.3.0",
  summary: "A friendly, quick video editor: a program monitor over a multi-track timeline in a resizable split, a media bin (drop, import, library, drag onto a lane), text presets, a clip inspector and effects, aspect switch, versions, the project file and export with progress; a bottom sheet on phones.",
  category: "studio",
  composedOf: ["VideoViewer", "MediaTimeline", "Splitter", "Tabs", "Drawer", "Dialog", "Toolbar", "TextInput", "IconButton", "Button", "Segmented", "Menu", "Slider", "NumberInput", "Toggle", "Textarea", "ColorInput", "Progress", "Picture", "Empty"],
  behaviors: ["drag (draggable, dragGhost)", "dropzone"],
  hubs: [],
});
