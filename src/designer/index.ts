// march/designer — the UI designer: a drag-and-drop page designer for .tsx files (UiDesigner and its parts:
// DesignPalette, DesignCanvas, DesignLayers, DesignInspector, createDesigner) on the headless core (march/designer/core:
// the JSX tree with exact ranges, clean text edits, the design model with undo). Its own entry (not in march/ui):
// only a page that designs loads it. MarchIDE uses it for the design view of a .tsx file.
export * from "./core.ts";
export * from "../components/composite/ui-designer/index.ts";
