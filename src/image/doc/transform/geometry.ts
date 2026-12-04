// Moving the pieces of a document through one matrix: a layer's pixels, masks, paths, text placement, smart object
// placement and artboard rectangle; and the document-level items (channels, selection, paths, guides, slices, notes,
// count points, color samplers). Free transform, auto-align and every canvas operation share these, so all of them
// keep layers, masks, selection and guides aligned the same way. Call inside doc.change().

import type { ImageDocument } from "../document.ts";
import { walk, type Layer, type LiveShape } from "../layers.ts";
import { clonePath, type PathData } from "../paths.ts";
import { Mask, type Rect } from "../tiles.ts";
import { apply, boundsOf, chain, isAffine, isIdentity, mapRect, tidy, toPathAffine, fromPathAffine, type Mat3 } from "./matrix.ts";
import { replaceRaster, transformMask, transformRaster, type ResampleMethod } from "./resample.ts";
import { clamp } from "../../../core/util.ts";

/** Map every anchor and handle of a path (projective maps move handles as points: close for small perspective). */
export function mapPath(p: PathData, m: Mat3): PathData {
  const q = clonePath(p);
  for (const sp of q.subpaths) for (const a of sp.anchors) {
    [a.x, a.y] = apply(m, a.x, a.y); [a.ix, a.iy] = apply(m, a.ix, a.iy); [a.ox, a.oy] = apply(m, a.ox, a.oy);
  }
  // a mirroring map reverses the winding: keep the fill the same under nonzero
  return q;
}

const isTranslate = (m: Mat3): boolean => isAffine(m) && Math.abs(m[0]! - 1) < 1e-12 && Math.abs(m[4]! - 1) < 1e-12 && !m[1] && !m[3];
const isScaleTranslate = (m: Mat3): boolean => isAffine(m) && !m[1] && !m[3] && m[0]! > 0 && m[4]! > 0;

function mapLive(s: LiveShape, m: Mat3): LiveShape | undefined {
  if (!isScaleTranslate(m)) return undefined;
  const sx = m[0]!, sy = m[4]!, P = (x: number, y: number): [number, number] => apply(m, x, y);
  switch (s.type) {
    case "rect": { const [x, y] = P(s.x, s.y); return { ...s, x, y, w: s.w * sx, h: s.h * sy, radius: s.radius.map((r) => r * Math.min(sx, sy)) as [number, number, number, number] }; }
    case "ellipse": { const [cx, cy] = P(s.cx, s.cy); return { ...s, cx, cy, rx: s.rx * sx, ry: s.ry * sy }; }
    case "polygon": { if (Math.abs(sx - sy) > 1e-9) return undefined; const [cx, cy] = P(s.cx, s.cy); return { ...s, cx, cy, r: s.r * sx }; }
    case "line": { const [x1, y1] = P(s.x1, s.y1), [x2, y2] = P(s.x2, s.y2); return { ...s, x1, y1, x2, y2 }; }
    case "custom": { const [x, y] = P(s.x, s.y); return { ...s, x, y, w: s.w * sx, h: s.h * sy }; }
  }
}

export interface MapLayerOptions {
  method?: ResampleMethod | undefined;
  /** Move the pixel content (raster, text / smart placement, shape path). */
  content?: boolean | undefined;
  /** Move the layer mask (only when linked, unless `force`). */
  mask?: boolean | undefined;
  /** Move the vector mask (only when linked, unless `force`). */
  vector?: boolean | undefined;
  /** Move masks even when they are unlinked (canvas operations move everything). */
  force?: boolean | undefined;
  /** New document size for masks (canvas operations); defaults to the current size. */
  width?: number | undefined;
  height?: number | undefined;
  /** Clip produced pixels to this rectangle (crop with "delete cropped pixels"). */
  clip?: Rect | undefined;
}

/** Map one layer (not its children) through `m`. */
export function mapLayer(doc: ImageDocument, l: Layer, m: Mat3, o: MapLayerOptions = {}): void {
  const method = o.method ?? "bicubic";
  const W = o.width ?? doc.width, H = o.height ?? doc.height;
  if (o.content !== false) {
    if (l.kind === "text") {
      if (!l.text.matrix && isTranslate(m)) {
        const f = l.text.frame, dx = m[2]!, dy = m[5]!;
        l.text.frame = f.type === "path" ? { ...f, path: mapPath(f.path, m) } : { ...f, x: f.x + dx, y: f.y + dy };
      } else l.text.matrix = toPathAffine(tidy(chain(m, l.text.matrix ? fromPathAffine(l.text.matrix) : [1, 0, 0, 0, 1, 0, 0, 0, 1])));
    } else if (l.kind === "shape") {
      l.path = mapPath(l.path, m);
      if (l.live) { const live = mapLive(l.live, m); if (live) l.live = live; else delete l.live; }
    } else if (l.kind === "smart") {
      l.matrix = tidy(chain(m, l.matrix));
    } else if (l.kind === "artboard") {
      l.rect = boundsOf(mapRect(m, l.rect));
    }
    if ("raster" in l && !isIdentity(m)) {
      const r = transformRaster(l.raster, m, { method, clip: o.clip });
      replaceRaster(l.raster, r);
    } else if ("raster" in l && o.clip) {
      replaceRaster(l.raster, transformRaster(l.raster, m, { method, clip: o.clip }));
    }
  }
  if (l.mask && o.mask !== false && (o.force || l.mask.linked)) {
    if (!isIdentity(m) || W !== l.mask.mask.width || H !== l.mask.mask.height) l.mask = { ...l.mask, mask: transformMask(l.mask.mask, m, W, H, method === "nearest" ? "nearest" : "bilinear") };
  }
  if (l.vectorMask && o.vector !== false && (o.force || l.vectorMask.linked)) l.vectorMask = { ...l.vectorMask, path: mapPath(l.vectorMask.path, m) };
}

/** Map a document-size mask to a new size (selection, channels). */
export function mapMask(mask: Mask, m: Mat3, w: number, h: number, method: ResampleMethod = "bilinear"): Mask {
  return transformMask(mask, m, w, h, method === "nearest" ? "nearest" : "bilinear");
}

export interface MapDocOptions {
  method?: ResampleMethod | undefined;
  width: number;
  height: number;
  /** Clip layer pixels to the new canvas (crop: delete cropped pixels). Default true. */
  clip?: boolean | undefined;
  /** Scale factor for layer styles (Image Size › Scale Styles). */
  styleScale?: number | undefined;
}

/**
 * Map the whole document through `m` into a canvas of width × height: every layer (pixels, masks, paths, text, smart
 * objects, artboards), channels, selection, paths, guides, slices, notes, counts and samplers. Call inside doc.change().
 */
export function mapDocument(doc: ImageDocument, m: Mat3, o: MapDocOptions): void {
  const W = Math.max(1, Math.round(o.width)), H = Math.max(1, Math.round(o.height));
  const clip = o.clip === false ? undefined : { x: 0, y: 0, w: W, h: H };
  for (const [l] of walk(doc.layers)) {
    mapLayer(doc, l, m, { method: o.method, force: true, width: W, height: H, clip });
    if (o.styleScale && o.styleScale !== 1 && l.styles) scaleStyles(l.styles as unknown as Record<string, unknown>, o.styleScale);
  }
  const mm = (k: Mask): Mask => mapMask(k, m, W, H, o.method);
  doc.channels = doc.channels.map((c) => ({ ...c, mask: mm(c.mask) }));
  if (doc.selection) { const s = mm(doc.selection); doc.selection = s.isEmpty() ? null : s; }
  doc.paths = doc.paths.map((p) => ({ ...p, path: mapPath(p.path, m) }));
  // guides survive maps that keep axes (scale, move, flip, 90° turns: x and y guides swap)
  const axisSwap = isAffine(m) && Math.abs(m[0]!) < 1e-12 && Math.abs(m[4]!) < 1e-12;
  const axisKeep = isAffine(m) && Math.abs(m[1]!) < 1e-12 && Math.abs(m[3]!) < 1e-12;
  if (axisKeep || axisSwap) {
    doc.guides = doc.guides.map((g) => {
      const p = g.axis === "x" ? apply(m, g.pos, 0) : apply(m, 0, g.pos);
      const axis = axisSwap ? (g.axis === "x" ? "y" : "x") : g.axis;
      return { ...g, axis, pos: axis === "x" ? p[0] : p[1] };
    }).filter((g) => g.pos >= 0 && g.pos <= (g.axis === "x" ? W : H));
  } else doc.guides = [];
  doc.slices = doc.slices.map((s) => ({ ...s, rect: boundsOf(mapRect(m, s.rect)) })).filter((s) => s.rect.w > 0 && s.rect.h > 0 && s.rect.x < W && s.rect.y < H && s.rect.x + s.rect.w > 0 && s.rect.y + s.rect.h > 0);
  doc.notes = doc.notes.map((n) => { const [x, y] = apply(m, n.x, n.y); return { ...n, x: clampTo(x, W), y: clampTo(y, H) }; });
  doc.counts = doc.counts.map((c) => ({ ...c, points: c.points.map(([x, y]) => apply(m, x, y)).filter(([x, y]) => x >= 0 && y >= 0 && x <= W && y <= H) }));
  doc.samplers = doc.samplers.map((s) => { const [x, y] = apply(m, s.x, s.y); return { ...s, x, y }; }).filter((s) => s.x >= 0 && s.y >= 0 && s.x < W && s.y < H);
  doc.width = W; doc.height = H;
}

const clampTo = (v: number, max: number): number => clamp(v, 0, max);

/** Scale every length in a layer style (sizes, distances, softening; percentages and angles stay). */
export function scaleStyles(s: Record<string, unknown>, k: number): void {
  const LEN = new Set(["size", "distance", "soften"]);
  const visit = (o: Record<string, unknown>): void => {
    for (const [key, v] of Object.entries(o)) {
      if (typeof v === "number" && LEN.has(key)) o[key] = v * k;
      else if (v && typeof v === "object" && !ArrayBuffer.isView(v)) visit(v as Record<string, unknown>);
    }
  };
  visit(s);
}
