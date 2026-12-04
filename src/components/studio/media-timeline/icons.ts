// The editing glyphs of MediaTimeline that the shared glyph set does not have (24 × 24, stroked like the others).
import { defineIcon } from "../../../icons/svg.ts";

export const pointer = /* @__PURE__ */ defineIcon("mtl-pointer", ["M4 3l6.8 17 2.4-7.1 7.1-2.4L4 3z", "M13.5 13.5l6 6"]);
export const scissors = /* @__PURE__ */ defineIcon("mtl-scissors", ["M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0", "M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0", "M20 4 8.1 15.9", "M14.5 14.5 20 20", "M8.1 8.1 12 12"]);
export const roll = /* @__PURE__ */ defineIcon("mtl-roll", ["M12 3v18", "m7 8-4 4 4 4", "m17 8 4 4-4 4"]);
export const slip = /* @__PURE__ */ defineIcon("mtl-slip", ["M3 6h18v12H3z", "m9 10-2 2 2 2", "m15 10 2 2-2 2"]);
export const slide = /* @__PURE__ */ defineIcon("mtl-slide", ["M8 7h8v10H8z", "M2 12h3", "M19 12h3", "m3.5 10-1.5 2 1.5 2", "m20.5 10 1.5 2-1.5 2"]);
export const hand = /* @__PURE__ */ defineIcon("mtl-hand", ["M18 11V6a2 2 0 0 0-4 0v5", "M14 10V4a2 2 0 0 0-4 0v6", "M10 10.5V6a2 2 0 0 0-4 0v8", "M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"]);
export const magnet = /* @__PURE__ */ defineIcon("mtl-magnet", ["m6 15-4-4 6.8-6.8a7.8 7.8 0 0 1 11 11L13 22l-4-4 6.4-6.4a2.1 2.1 0 0 0-3-3L6 15", "m5 8 4 4", "m12 15 4 4"]);
export const zoomIn = /* @__PURE__ */ defineIcon("mtl-zoom-in", ["M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14", "m21 21-4.3-4.3", "M11 8v6", "M8 11h6"]);
export const zoomOut = /* @__PURE__ */ defineIcon("mtl-zoom-out", ["M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14", "m21 21-4.3-4.3", "M8 11h6"]);
export const fit = /* @__PURE__ */ defineIcon("mtl-fit", ["M3 12h18", "m7 8-4 4 4 4", "m17 8 4 4-4 4", "M3 4v16", "M21 4v16"]);
export const volume = /* @__PURE__ */ defineIcon("mtl-volume", ["M11 5 6 9H2v6h4l5 4V5z", "M15.5 8.5a5 5 0 0 1 0 7", "M19 5a10 10 0 0 1 0 14"]);
export const volumeOff = /* @__PURE__ */ defineIcon("mtl-volume-off", ["M11 5 6 9H2v6h4l5 4V5z", "m22 9-6 6", "m16 9 6 6"]);
export const record = /* @__PURE__ */ defineIcon("mtl-record", ["M12 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12"], true);
