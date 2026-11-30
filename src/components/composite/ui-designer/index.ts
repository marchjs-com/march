// UiDesigner (march/designer): a drag-and-drop page designer for a .tsx file. The page is drawn by its real code
// (`content`: an iframe of the app built with source marks); the palette lists every component, the layers show the
// file's element tree, the inspector edits the selected element's props, and every action is a clean edit of the
// file's text (march/designer: exact ranges, comments and hand-written code kept), so the developer can switch to the
// code at any time and keep writing by hand: the design follows. Its parts are exported on their own (DesignPalette,
// DesignCanvas, DesignLayers, DesignInspector, DesignPreview) for an IDE that places them in its own panels.
//
// This entry is small on purpose: the model (createDesigner: the file's tree, selection, edits, undo) and the plugin
// load with it; every screen (UiDesigner, the palette, the canvas with its drag and drop, the layers, the inspector,
// the in-page preview, the design-mode screen) is its own chunk, loaded the first time it is drawn, with a skeleton
// in its place meanwhile (march/lazy). A page that only reads or edits TSX never downloads the screens.
import "./ui-designer.css";
import { messages } from "../../../core/i18n.ts";
import { lazy } from "../../../dom/lazy.ts";
import type { UiDesignerProps } from "./ui.ts";
import type { DesignPaletteProps } from "./palette.ts";
import type { DesignCanvasProps } from "./canvas.ts";
import type { DesignLayersProps } from "./layers.ts";
import type { DesignInspectorProps } from "./inspector.ts";
import type { DesignPreviewProps } from "./preview.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { createDesigner, designKey, type Designer, type DesignerOptions, type DesignDrag, type DesignDrop } from "./designer.ts";
export { designModePlugin, type DesignModeOptions, type DesignModeService } from "./plugin.ts";
export type { UiDesignerProps, DesignPaletteProps, DesignCanvasProps, DesignLayersProps, DesignInspectorProps, DesignPreviewProps };
export type { DesignDevice } from "./canvas.ts";
export { DEVICES } from "./devices.ts";

/** `<UiDesigner file={{ path: "src/main.tsx", text: $code, set: (t) => $code = t }} palette={items} content={frame} />` (loads on first use) */
export const UiDesigner = lazy<UiDesignerProps>(() => import("./ui.ts"), { pick: "UiDesigner", placeholder: "block", height: "24rem" });
/** `<DesignPalette designer={d} categories={{ actions: "Eylemler", layout: "Yerleşim" }} />` (loads on first use) */
export const DesignPalette = lazy<DesignPaletteProps>(() => import("./palette.ts"), { pick: "DesignPalette", placeholder: "text" });
/** `<DesignCanvas designer={d} content={iframe} />` (loads on first use) */
export const DesignCanvas = lazy<DesignCanvasProps>(() => import("./canvas.ts"), { pick: "DesignCanvas", placeholder: "block" });
/** `<DesignLayers designer={d} />` (loads on first use) */
export const DesignLayers = lazy<DesignLayersProps>(() => import("./layers.ts"), { pick: "DesignLayers", placeholder: "text" });
/** `<DesignInspector designer={d} />` (loads on first use) */
export const DesignInspector = lazy<DesignInspectorProps>(() => import("./inspector.ts"), { pick: "DesignInspector", placeholder: "text" });
/** `<DesignCanvas designer={d} content={<DesignPreview designer={d} components={ui} />} />` (loads on first use) */
export const DesignPreview = lazy<DesignPreviewProps>(() => import("./preview.ts"), { pick: "DesignPreview", placeholder: "block" });
