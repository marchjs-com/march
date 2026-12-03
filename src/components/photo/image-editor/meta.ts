import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ImageEditor",
  status: "experimental",
  since: "0.4.0",
  category: "photo",
  summary: "A photo editor from the photo parts: the quick variant crops, applies a look at a strength and adjusts light and colour, one step at a time, with undo / redo, hold to compare and the predicted file size; Done hands back the encoded file and the edit.",
  composedOf: ["ImageView", "CropBox", "FilterStrip", "AdjustSlider", "ToolRail", "UndoRedo", "Button", "Chip"],
  behaviors: ["non-destructive edit list", "undo / redo", "export"],
  hubs: [],
});
