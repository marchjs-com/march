import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MindMap",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "A central topic with coloured branches on both sides and curved connectors in a zoomable view; edits like an outliner (Enter sibling, Tab child, F2 rename, Delete, Space fold, Ctrl+Z), arrows move by direction, every change glides; bind:value, readonly.",
  composedOf: ["ZoomPan", "Badge", "TextInput"],
  behaviors: ["motion engine", "spatial keyboard", "shared tree layout", "undo / redo"],
});
