// Document operations, each one history step: image size (pixels, percent or print size with resolution; resample
// method; constrain proportions; scale styles), canvas size (nine anchors, relative, extension color), rotate canvas
// (90° CW / CCW, 180°, any angle), flip canvas, crop (delete or hide cropped pixels; rotated crop box; target size),
// perspective crop, trim, reveal all and straighten. They move every layer (pixels, masks, shape paths, text, smart
// object matrices, artboards), channels, selection, paths, guides, slices, notes and count points together.

import type { ImageDocument } from "../document.ts";
import { walk, type Layer, type RGBA } from "../layers.ts";
import { renderRegion } from "../composite.ts";
import { Mask, TiledRaster, rectUnion, type Rect } from "../tiles.ts";
import { mapDocument } from "./geometry.ts";
import { layerBounds } from "./free.ts";
import { apply, chain, invert, quadToQuad, rotate, scale, tidy, translate, type Mat3, type Pt, type Quad } from "./matrix.ts";
import { replaceRaster, type ResampleMethod } from "./resample.ts";

export type Anchor9 = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type PrintUnit = "in" | "cm" | "mm" | "pt" | "pc";
const PER_INCH: Record<PrintUnit, number> = { in: 1, cm: 2.54, mm: 25.4, pt: 72, pc: 6 };

const backgroundOf = (doc: ImageDocument): Layer | null => { const l = doc.layers[0]; return l && doc.isBackground(l) ? l : null; };

/** Put the background layer over a solid color across the whole canvas and clip it to the canvas. */
function settleBackground(doc: ImageDocument, color: RGBA | null): void {
  const bg = backgroundOf(doc);
  if (!bg || !("raster" in bg)) return;
  const W = doc.width, H = doc.height, r = bg.raster;
  const out = new TiledRaster(r.depth);
  for (let y0 = 0; y0 < H; y0 += 256) for (let x0 = 0; x0 < W; x0 += 256) {
    const w = Math.min(256, W - x0), h = Math.min(256, H - y0), px = r.read(x0, y0, w, h);
    if (color) for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3]!, oa = a + color[3] * (1 - a);
      for (let c = 0; c < 3; c++) px[i + c] = oa > 0 ? (px[i + c]! * a + color[c]! * color[3] * (1 - a)) / oa : 0;
      px[i + 3] = oa;
    }
    out.write(x0, y0, w, h, px);
  }
  replaceRaster(r, out);
}

/** Pick a method for "automatic": smoother when enlarging, sharper when reducing. */
const autoMethod = (k: number, m: ResampleMethod | "auto" | undefined): ResampleMethod => (!m || m === "auto" ? (k > 1 ? "bicubic-smoother" : k < 1 ? "bicubic-sharper" : "bicubic") : m);

export interface ImageSizeOptions {
  /** Target width / height in pixels. */
  width?: number | undefined;
  height?: number | undefined;
  /** Target as a percentage of the current size (both sides unless width / height percent are given). */
  percent?: number | undefined;
  widthPercent?: number | undefined;
  heightPercent?: number | undefined;
  /** Print size (with `dpi`, or the document's). */
  print?: { width?: number | undefined; height?: number | undefined; unit: PrintUnit } | undefined;
  dpi?: number | undefined;
  /** false: only the resolution changes (print size follows), the pixels stay. Default true. */
  resample?: boolean | undefined;
  method?: ResampleMethod | "auto" | undefined;
  /** Keep the aspect ratio. Default true. */
  constrain?: boolean | undefined;
  /** Scale layer style sizes with the image. Default true. */
  scaleStyles?: boolean | undefined;
}

/** Image › Image Size. */
export function imageSize(doc: ImageDocument, o: ImageSizeOptions): boolean {
  const w0 = doc.width, h0 = doc.height, constrain = o.constrain !== false;
  const dpi = o.dpi ?? doc.dpi;
  if (o.resample === false) {
    // resolution only: pixels unchanged, the print size follows (or the print size sets the resolution)
    let nd = dpi;
    if (o.print?.width) nd = w0 / (o.print.width / PER_INCH[o.print.unit]);
    else if (o.print?.height) nd = h0 / (o.print.height / PER_INCH[o.print.unit]);
    if (nd === doc.dpi) return false;
    doc.change("Image Size", () => { doc.dpi = nd; }, "image-size");
    return true;
  }
  let W: number | undefined = o.width, H: number | undefined = o.height;
  if (o.print) {
    if (o.print.width) W = (o.print.width / PER_INCH[o.print.unit]) * dpi;
    if (o.print.height) H = (o.print.height / PER_INCH[o.print.unit]) * dpi;
  }
  if (o.percent != null) { W ??= (w0 * o.percent) / 100; H ??= (h0 * o.percent) / 100; }
  if (o.widthPercent != null) W = (w0 * o.widthPercent) / 100;
  if (o.heightPercent != null) H = (h0 * o.heightPercent) / 100;
  if (W == null && H == null) { if (dpi === doc.dpi) return false; doc.change("Image Size", () => { doc.dpi = dpi; }, "image-size"); return true; }
  if (constrain) { if (W == null) W = (H! * w0) / h0; else if (H == null) H = (W * h0) / w0; }
  W = Math.max(1, Math.round(W ?? w0)); H = Math.max(1, Math.round(H ?? h0));
  if (W === w0 && H === h0 && dpi === doc.dpi) return false;
  const kx = W / w0, ky = H / h0;
  const method = autoMethod(Math.sqrt(kx * ky), o.method);
  doc.change("Image Size", () => {
    mapDocument(doc, scale(kx, ky), { width: W!, height: H!, method, clip: false, styleScale: o.scaleStyles === false ? 1 : Math.sqrt(kx * ky) });
    doc.dpi = dpi;
  }, "image-size");
  return true;
}

/** Image › Canvas Size: grow or shrink the canvas around one of nine anchors (0 = top left … 8 = bottom right). */
export function canvasSize(doc: ImageDocument, o: { width: number; height: number; anchor?: Anchor9 | undefined; relative?: boolean | undefined; color?: RGBA | null | undefined }): boolean {
  const W = Math.max(1, Math.round(o.relative ? doc.width + o.width : o.width)), H = Math.max(1, Math.round(o.relative ? doc.height + o.height : o.height));
  if (W === doc.width && H === doc.height) return false;
  const a = o.anchor ?? 4, dx = Math.round(((a % 3) * (W - doc.width)) / 2), dy = Math.round((Math.floor(a / 3) * (H - doc.height)) / 2);
  doc.change("Canvas Size", () => {
    mapDocument(doc, translate(dx, dy), { width: W, height: H, clip: false });
    settleBackground(doc, o.color === undefined ? [1, 1, 1, 1] : o.color);
  }, "canvas-size");
  return true;
}

/** Image › Image Rotation: 90 (clockwise), −90, 180 or any angle in degrees (the canvas grows to hold it). */
export function rotateCanvas(doc: ImageDocument, degrees: number, o: { method?: ResampleMethod | undefined; color?: RGBA | null | undefined } = {}): boolean {
  const d = ((degrees % 360) + 360) % 360;
  if (!d) return false;
  const w = doc.width, h = doc.height;
  let M: Mat3, W: number, H: number;
  if (d === 90) { M = [0, -1, h, 1, 0, 0, 0, 0, 1]; W = h; H = w; }
  else if (d === 270) { M = [0, 1, 0, -1, 0, w, 0, 0, 1]; W = h; H = w; }
  else if (d === 180) { M = [-1, 0, w, 0, -1, h, 0, 0, 1]; W = w; H = h; }
  else {
    const t = (d * Math.PI) / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
    W = Math.ceil(w * c + h * s - 1e-6); H = Math.ceil(w * s + h * c - 1e-6);
    M = tidy(chain(translate(W / 2, H / 2), rotate(t), translate(-w / 2, -h / 2)));
  }
  const label = d === 90 ? "Rotate 90° Clockwise" : d === 270 ? "Rotate 90° Counter Clockwise" : d === 180 ? "Rotate 180°" : "Rotate Canvas";
  doc.change(label, () => {
    mapDocument(doc, M, { width: W, height: H, method: o.method ?? "bicubic", clip: false });
    if (d % 90) settleBackground(doc, o.color === undefined ? [1, 1, 1, 1] : o.color);
  }, "rotate-canvas");
  return true;
}

/** Image › Image Rotation › Flip Canvas Horizontal / Vertical. */
export function flipCanvas(doc: ImageDocument, axis: "h" | "v"): boolean {
  const M: Mat3 = axis === "h" ? [-1, 0, doc.width, 0, 1, 0, 0, 0, 1] : [1, 0, 0, 0, -1, doc.height, 0, 0, 1];
  doc.change(axis === "h" ? "Flip Canvas Horizontal" : "Flip Canvas Vertical", () => mapDocument(doc, M, { width: doc.width, height: doc.height, clip: false }), "flip-canvas");
  return true;
}

export interface CropOptions {
  /** Delete the pixels outside the crop (true) or keep them hidden beyond the canvas. Default true. */
  deleteCropped?: boolean | undefined;
  /** Rotation of the crop box about its center, degrees (the crop tool's straighten). */
  angle?: number | undefined;
  /** Resample to this size (crop tool W × H). */
  width?: number | undefined;
  height?: number | undefined;
  dpi?: number | undefined;
  method?: ResampleMethod | undefined;
  /** Background color for canvas area beyond the old canvas (background layer only). */
  color?: RGBA | null | undefined;
}

/** The matrix and size of a crop. */
export function cropMatrix(rect: Rect, o: CropOptions = {}): { m: Mat3; width: number; height: number } {
  const W = Math.max(1, Math.round(o.width ?? rect.w)), H = Math.max(1, Math.round(o.height ?? rect.h));
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2, t = ((o.angle ?? 0) * Math.PI) / 180;
  const m = tidy(chain(scale(W / rect.w, H / rect.h), translate(rect.w / 2, rect.h / 2), rotate(-t), translate(-cx, -cy)));
  return { m, width: W, height: H };
}

/**
 * Crop to a rectangle (optionally rotated, optionally resampled). Returns the area of the new canvas that lay outside
 * the old one (for content-aware fill), or null when nothing changed.
 */
export function crop(doc: ImageDocument, rect: Rect, o: CropOptions = {}, label = "Crop"): Mask | null {
  if (rect.w < 1 || rect.h < 1) return null;
  const { m, width, height } = cropMatrix(rect, o);
  const exposed = exposedArea(doc, m, width, height);
  const method = o.method ?? "bicubic";
  doc.change(label, () => {
    mapDocument(doc, m, { width, height, method, clip: o.deleteCropped !== false });
    if (o.dpi) doc.dpi = o.dpi;
    settleBackground(doc, o.color === undefined ? [1, 1, 1, 1] : o.color);
  }, "crop");
  return exposed;
}

/** Pixels of a new canvas (width × height) that come from outside the old canvas through `m` (null = none). */
export function exposedArea(doc: ImageDocument, m: Mat3, width: number, height: number): Mask | null {
  const inv = invert(m);
  if (!inv) return null;
  const out = new Mask(width, height);
  let any = false;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [u, v] = apply(inv, x + 0.5, y + 0.5);
    if (u < 0 || v < 0 || u > doc.width || v > doc.height) { out.data[y * width + x] = 255; any = true; }
  }
  return any ? out : null;
}

/** Perspective crop: the quad (tl, tr, br, bl) becomes a rectangle (size from the quad's sides unless given). */
export function perspectiveCrop(doc: ImageDocument, quad: Quad, o: { width?: number | undefined; height?: number | undefined; dpi?: number | undefined; method?: ResampleMethod | undefined } = {}): boolean {
  const d = (a: Pt, b: Pt): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const W = Math.max(1, Math.round(o.width ?? (d(quad[0], quad[1]) + d(quad[3], quad[2])) / 2));
  const H = Math.max(1, Math.round(o.height ?? (d(quad[0], quad[3]) + d(quad[1], quad[2])) / 2));
  const m = quadToQuad(quad, [[0, 0], [W, 0], [W, H], [0, H]]);
  if (!m) return false;
  doc.change("Perspective Crop", () => {
    mapDocument(doc, tidy(m), { width: W, height: H, method: o.method ?? "bicubic", clip: true });
    if (o.dpi) doc.dpi = o.dpi;
    settleBackground(doc, [1, 1, 1, 1]);
  }, "crop");
  return true;
}

/** The rectangle Trim would keep. */
export function trimBounds(doc: ImageDocument, o: { based?: "transparent" | "top-left" | "bottom-right" | undefined; top?: boolean | undefined; bottom?: boolean | undefined; left?: boolean | undefined; right?: boolean | undefined } = {}): Rect | null {
  const W = doc.width, H = doc.height, px = renderRegion(doc, doc.bounds);
  const based = o.based ?? "transparent";
  const ref = based === "top-left" ? 0 : (W * H - 1) * 4;
  const keep = (i: number): boolean => {
    if (based === "transparent") return px[i + 3]! > 0.5 / 255;
    for (let c = 0; c < 4; c++) if (Math.abs(px[i + c]! - px[ref + c]!) > 0.5 / 255) return true;
    return false;
  };
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (keep((y * W + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) return null;
  if (o.left === false) x0 = 0;
  if (o.top === false) y0 = 0;
  if (o.right === false) x1 = W - 1;
  if (o.bottom === false) y1 = H - 1;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Image › Trim: crop away transparent or one-color borders. */
export function trim(doc: ImageDocument, o: Parameters<typeof trimBounds>[1] = {}): boolean {
  const r = trimBounds(doc, o);
  if (!r || (r.x === 0 && r.y === 0 && r.w === doc.width && r.h === doc.height)) return false;
  crop(doc, r, { deleteCropped: true }, "Trim");
  return true;
}

/** Image › Reveal All: grow the canvas to show every layer's pixels. */
export function revealAll(doc: ImageDocument, o: { color?: RGBA | null | undefined } = {}): boolean {
  let b: Rect | null = doc.bounds;
  for (const [l] of walk(doc.layers)) b = rectUnion(b, layerBounds(doc, l));
  if (!b || (b.x >= 0 && b.y >= 0 && b.x + b.w <= doc.width && b.y + b.h <= doc.height)) return false;
  const x0 = Math.floor(b.x), y0 = Math.floor(b.y), W = Math.ceil(b.x + b.w) - x0, H = Math.ceil(b.y + b.h) - y0;
  doc.change("Reveal All", () => {
    mapDocument(doc, translate(-x0, -y0), { width: W, height: H, clip: false });
    settleBackground(doc, o.color === undefined ? [1, 1, 1, 1] : o.color);
  }, "canvas-size");
  return true;
}

/** The angle (degrees) that makes a drawn line level or plumb, whichever is nearer. */
export function straightenAngle(x1: number, y1: number, x2: number, y2: number): number {
  const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  // nearest multiple of 90° to the line's direction, then turn the difference back
  const target = Math.round(a / 90) * 90;
  return target - a;
}

/** Straighten by a drawn line: rotate the canvas, then (by default) crop to the largest upright rectangle of the original aspect. */
export function straighten(doc: ImageDocument, line: [number, number, number, number], o: { crop?: boolean | undefined; method?: ResampleMethod | undefined; color?: RGBA | null | undefined } = {}): boolean {
  const ang = straightenAngle(...line);
  if (Math.abs(ang) < 1e-6) return false;
  const w = doc.width, h = doc.height, t = Math.abs((ang * Math.PI) / 180), c = Math.cos(t), s = Math.sin(t);
  doc.change("Straighten", () => {
    rotateCanvas(doc, ang, o);
    if (o.crop !== false) {
      const k = Math.min(w / (w * c + h * s), h / (w * s + h * c));
      const cw = Math.floor(w * k), ch = Math.floor(h * k);
      crop(doc, { x: Math.round((doc.width - cw) / 2), y: Math.round((doc.height - ch) / 2), w: cw, h: ch }, { deleteCropped: true, color: o.color });
    }
  }, "straighten");
  return true;
}
