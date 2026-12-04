// The monitor glyphs of VideoViewer that the shared glyph set does not have (24 × 24, stroked like the others).
import { defineIcon } from "../../../icons/svg.ts";

export const stepBack = /* @__PURE__ */ defineIcon("vv-step-back", ["M19 5v14L9 12z", "M5 5v14"]);
export const toEnd = /* @__PURE__ */ defineIcon("vv-to-end", ["M18 5v14", "M5 5.5v13a1 1 0 0 0 1.5.8L15 13a1.2 1.2 0 0 0 0-2L6.5 4.7A1 1 0 0 0 5 5.5z"]);
export const loop = /* @__PURE__ */ defineIcon("vv-loop", ["M17 2l3 3-3 3", "M4 11V9a4 4 0 0 1 4-4h12", "M7 22l-3-3 3-3", "M20 13v2a4 4 0 0 1-4 4H4"]);
export const guides = /* @__PURE__ */ defineIcon("vv-guides", ["M3 5h18v14H3z", "M9 5v14", "M15 5v14", "M3 10h18", "M3 14h18"]);
export const proxy = /* @__PURE__ */ defineIcon("vv-proxy", ["M13 2 4 14h7l-1 8 9-12h-7z"]);
export const fit = /* @__PURE__ */ defineIcon("vv-fit", ["M4 9V4h5", "M20 9V4h-5", "M4 15v5h5", "M20 15v5h-5", "M8 8h8v8H8z"]);
export const actual = /* @__PURE__ */ defineIcon("vv-actual", ["M3 4h18v16H3z", "M8 9v6", "M16 9v6", "M12 10.5v.01", "M12 13.5v.01"]);
export const fullscreen = /* @__PURE__ */ defineIcon("vv-fullscreen", ["M4 9V4h5", "M20 9V4h-5", "M4 15v5h5", "M20 15v5h-5"]);
export const exitFullscreen = /* @__PURE__ */ defineIcon("vv-exit-fullscreen", ["M9 4v5H4", "M15 4v5h5", "M9 20v-5H4", "M15 20v-5h5"]);
