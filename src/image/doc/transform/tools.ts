// The geometric tools: free transform (Ctrl+T), crop (C), perspective crop, puppet warp and liquify. Each keeps its
// session in ctx.shared and, while it holds an unfinished edit, publishes `ctx.shared.renderOptions` (RenderOptions:
// layers to leave out, live pixel overrides) for the view to pass to renderRegion; overlays carry the rest.
// Enter commits one history step, Escape cancels.

import type { Tool, ToolContext, ToolOption, OverlayShape, PointerSample } from "../tools/tool.ts";
import { registerTool } from "../tools/tool.ts";
import type { Mask, Rect } from "../tiles.ts";
import type { ImageDocument } from "../document.ts";
import { FreeTransform, transformAgain, type HandleId, type TransformMode } from "./free.ts";
import { crop, perspectiveCrop, straightenAngle } from "./canvas-ops.ts";
import { apply, quadToQuad, type Pt, type Quad } from "./matrix.ts";
import { RESAMPLE_METHODS, replaceRaster, type ResampleMethod } from "./resample.ts";
import { WARP_STYLES, type WarpStyle } from "./warp.ts";
import { PuppetWarp, type PuppetDensity, type PuppetMode } from "./puppet.ts";
import { LIQUIFY_BRUSHES, LiquifyField, liquifyRegion, type LiquifyBrush } from "./liquify.ts";
import { TiledRaster, rectUnion } from "../tiles.ts";

const methodOption: ToolOption = { key: "method", label: "Interpolation", kind: "choice", default: "bicubic", options: RESAMPLE_METHODS };
const mods = (p: { shift: boolean; alt: boolean; ctrl: boolean; meta: boolean }): { shift: boolean; alt: boolean; ctrl: boolean } => ({ shift: p.shift, alt: p.alt, ctrl: p.ctrl || p.meta });

// ——— free transform ———

const NUMERIC = ["x", "y", "w", "h", "angle", "skew"] as const;
const FT = "freeTransform";

function ft(ctx: ToolContext): FreeTransform | null { return (ctx.shared[FT] as FreeTransform | undefined) ?? null; }

function ensureFt(ctx: ToolContext): FreeTransform | null {
  let t = ft(ctx);
  if (t) return t;
  const target = ctx.shared.editingMask ? "mask" : ctx.shared.editingVector ? "vector" : "auto";
  t = FreeTransform.begin(ctx.doc, { method: (ctx.options.method as ResampleMethod | undefined) ?? "bicubic", target, background: ctx.bg });
  if (!t) { ctx.announce("Nothing to transform"); return null; }
  t.proportional = ctx.options.proportional !== false;
  if (typeof ctx.options.reference === "number") t.setRefIndex(ctx.options.reference);
  const mode = ctx.options.mode as TransformMode | undefined;
  if (mode && mode !== "free") t.setMode(mode);
  ctx.shared[FT] = t;
  ctx.shared.renderOptions = t.renderOptions();
  pushNumeric(ctx, t);
  ctx.invalidate(null);
  return t;
}

/** Options-bar values → session (the UI changes options; the tool reads them on its next call). */
function syncFt(ctx: ToolContext, t: FreeTransform): void {
  const last = (ctx.shared.ftSynced ?? {}) as Record<string, unknown>, o = ctx.options;
  const changed = (k: string): boolean => o[k] !== undefined && o[k] !== last[k];
  if (changed("method")) t.method = o.method as ResampleMethod;
  if (changed("proportional")) t.proportional = o.proportional !== false;
  if (changed("reference") && typeof o.reference === "number") t.setRefIndex(o.reference);
  if (changed("mode")) t.setMode(o.mode as TransformMode);
  if (changed("warpStyle") || changed("bend") || changed("hDistort") || changed("vDistort")) {
    const st = (o.warpStyle as WarpStyle | undefined) ?? "none";
    if (st !== "none" || t.warp) t.setWarpStyle(st, Number(o.bend ?? 50), Number(o.hDistort ?? 0), Number(o.vDistort ?? 0));
  }
  if (changed("split") && o.split && o.split !== "none") t.splitWarp(Number(o.split));
  const num: Record<string, number> = {};
  for (const k of NUMERIC) if (changed(k) && typeof o[k] === "number") num[k] = o[k] as number;
  if (Object.keys(num).length) t.setNumeric(num);
  ctx.shared.ftSynced = { ...o };
}

/** Session → options bar (after a drag). */
function pushNumeric(ctx: ToolContext, t: FreeTransform): void {
  const n = t.numeric();
  for (const k of NUMERIC) ctx.setOption(k, Math.round(n[k] * 100) / 100);
  ctx.shared.ftSynced = { ...ctx.options };
}

function endFt(ctx: ToolContext): void { delete ctx.shared[FT]; delete ctx.shared.renderOptions; delete ctx.shared.ftSynced; ctx.invalidate(null); }

/** The Free Transform tool: scale, rotate, skew, distort or warp the layer or selection with handles or numeric entry, committed with Enter. */
export const transformTool: Tool = {
  id: "transform", group: "move", label: "Free Transform", icon: "transform", key: undefined,
  options: [
    methodOption,
    { key: "reference", label: "Reference point", kind: "choice", default: 4, options: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ value: String(i), label: ["Top left", "Top", "Top right", "Left", "Center", "Right", "Bottom left", "Bottom", "Bottom right"][i]! })) },
    { key: "mode", label: "Mode", kind: "choice", default: "free", options: ["free", "scale", "rotate", "skew", "distort", "perspective", "warp"].map((v) => ({ value: v, label: v[0]!.toUpperCase() + v.slice(1) })) },
    { key: "proportional", label: "Maintain aspect ratio", kind: "boolean", default: true },
    { key: "x", label: "X", kind: "number", unit: "px", default: 0 },
    { key: "y", label: "Y", kind: "number", unit: "px", default: 0 },
    { key: "w", label: "W", kind: "percent", default: 100 },
    { key: "h", label: "H", kind: "percent", default: 100 },
    { key: "angle", label: "Angle", kind: "angle", default: 0 },
    { key: "skew", label: "Skew", kind: "angle", default: 0 },
    { key: "warpStyle", label: "Warp", kind: "choice", default: "none", options: WARP_STYLES, visible: (o) => o.mode === "warp" },
    { key: "bend", label: "Bend", kind: "percent", min: -100, max: 100, default: 50, visible: (o) => o.mode === "warp" && o.warpStyle !== "none" },
    { key: "hDistort", label: "H distortion", kind: "percent", min: -100, max: 100, default: 0, visible: (o) => o.mode === "warp" && o.warpStyle !== "none" },
    { key: "vDistort", label: "V distortion", kind: "percent", min: -100, max: 100, default: 0, visible: (o) => o.mode === "warp" && o.warpStyle !== "none" },
    { key: "split", label: "Grid", kind: "choice", default: "none", options: [{ value: "none", label: "Default" }, { value: "3", label: "3 × 3" }, { value: "4", label: "4 × 4" }, { value: "5", label: "5 × 5" }], visible: (o) => o.mode === "warp" },
  ],
  activate: (ctx) => { ensureFt(ctx); },
  deactivate: (ctx) => { const t = ft(ctx); if (t) { t.commit(); endFt(ctx); } },
  cursor: (ctx, p) => { const t = ft(ctx); return t && p ? t.cursor(t.hit(p.x, p.y, ctx.zoom), mods(p)) : "default"; },
  down: (ctx, p) => { const t = ensureFt(ctx); if (t) { syncFt(ctx, t); t.down(p.x, p.y, mods(p), ctx.zoom); } },
  move: (ctx, p) => { const t = ft(ctx); if (t?.dragging) { t.move(p.x, p.y, mods(p)); ctx.invalidate(null); } },
  up: (ctx) => { const t = ft(ctx); if (t) { t.up(); pushNumeric(ctx, t); } },
  key_: (ctx, e) => {
    const t = ft(ctx);
    if (e.type !== "down" || !t) return false;
    if (e.key === "Enter") { transformTool.commit!(ctx); return true; }
    if (e.key === "Escape") { transformTool.cancel!(ctx); return true; }
    const step = e.shift ? 10 : 1, d: Record<string, Pt> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const mv = d[e.key];
    if (mv) { t.setNumeric({ x: t.numeric().x + mv[0], y: t.numeric().y + mv[1] }); pushNumeric(ctx, t); ctx.invalidate(null); return true; }
    return false;
  },
  commit: (ctx) => { const t = ft(ctx); if (!t) return; syncFt(ctx, t); t.commit(); endFt(ctx); },
  cancel: (ctx) => { const t = ft(ctx); if (!t) return; t.cancel(); endFt(ctx); },
  pending: (ctx) => !!ft(ctx),
  overlay: (ctx) => { const t = ft(ctx); if (!t) return []; syncFt(ctx, t); return t.overlay(); },
};

/** Edit › Transform › Again (Shift+Ctrl+T). */
export const transformAgainCommand = (doc: ImageDocument): boolean => !!transformAgain(doc);

// ——— crop ———

interface CropState { rect: Rect; angle: number; drag: { h: HandleId | "new" | "line"; start: Pt; rect: Rect; angle: number } | null; line: [number, number, number, number] | null }
const CROP = "crop";

const RATIOS: Record<string, number | null> = { free: null, "1:1": 1, "4:5": 4 / 5, "5:7": 5 / 7, "2:3": 2 / 3, "3:2": 3 / 2, "16:9": 16 / 9, "9:16": 9 / 16 };

function cropRatio(ctx: ToolContext): number | null {
  const r = String(ctx.options.ratio ?? "free");
  if (r === "original") return ctx.doc.width / ctx.doc.height;
  if (r === "wxh") { const w = Number(ctx.options.width), h = Number(ctx.options.height); return w > 0 && h > 0 ? w / h : null; }
  return RATIOS[r] ?? null;
}

function cropState(ctx: ToolContext): CropState {
  let s = ctx.shared[CROP] as CropState | undefined;
  if (!s) { s = { rect: { ...ctx.doc.bounds }, angle: 0, drag: null, line: null }; ctx.shared[CROP] = s; }
  return s;
}

/** Crop box corner in document space (local u, v in pixels from the box's top left). */
function cropPoint(s: CropState, u: number, v: number): Pt {
  const r = s.rect, cx = r.x + r.w / 2, cy = r.y + r.h / 2, t = (s.angle * Math.PI) / 180, c = Math.cos(t), sn = Math.sin(t);
  const x = u - r.w / 2, y = v - r.h / 2;
  return [cx + x * c - y * sn, cy + x * sn + y * c];
}
/** Document point → crop box local coordinates. */
function cropLocal(s: CropState, x: number, y: number): Pt {
  const r = s.rect, cx = r.x + r.w / 2, cy = r.y + r.h / 2, t = (-s.angle * Math.PI) / 180, c = Math.cos(t), sn = Math.sin(t);
  const dx = x - cx, dy = y - cy;
  return [dx * c - dy * sn + r.w / 2, dx * sn + dy * c + r.h / 2];
}

const CROP_HANDLES: Record<string, Pt> = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] };

function cropHit(s: CropState, x: number, y: number, zoom: number): HandleId {
  const r = 8 / zoom;
  for (const [id, [u, v]] of Object.entries(CROP_HANDLES)) { const [hx, hy] = cropPoint(s, u * s.rect.w, v * s.rect.h); if (Math.hypot(hx - x, hy - y) <= r) return id as HandleId; }
  const [u, v] = cropLocal(s, x, y);
  return u >= 0 && v >= 0 && u <= s.rect.w && v <= s.rect.h ? "move" : "rotate";
}

function cropGrid(s: CropState, kind: string): OverlayShape[] {
  const out: OverlayShape[] = [], w = s.rect.w, h = s.rect.h;
  const L = (u1: number, v1: number, u2: number, v2: number): void => { const a = cropPoint(s, u1 * w, v1 * h), b = cropPoint(s, u2 * w, v2 * h); out.push({ type: "line", x1: a[0], y1: a[1], x2: b[0], y2: b[1], color: "rgba(255,255,255,0.6)", width: 1 }); };
  if (kind === "thirds") for (const t of [1 / 3, 2 / 3]) { L(t, 0, t, 1); L(0, t, 1, t); }
  else if (kind === "golden") for (const t of [0.382, 0.618]) { L(t, 0, t, 1); L(0, t, 1, t); }
  else if (kind === "diagonal") { L(0, 0, 1, 1); L(1, 0, 0, 1); const m = Math.min(w, h); L(0, 0, m / w, m / h); L(1, 0, 1 - m / w, m / h); L(0, 1, m / w, 1 - m / h); L(1, 1, 1 - m / w, 1 - m / h); }
  else if (kind === "triangle") {
    // the diagonal and the perpendiculars to it from the other two corners
    const l2 = w * w + h * h, a = (h * h) / l2, b = (w * w) / l2;
    L(0, 1, 1, 0); L(0, 0, a, 1 - a); L(1, 1, b, a);
  }
  else if (kind === "grid") for (let i = 1; i < 8; i++) { L(i / 8, 0, i / 8, 1); L(0, i / 8, 1, i / 8); }
  return out;
}

/** The Crop tool: drag a crop box with ratio presets, rotate and straighten it, and press Enter to crop. */
export const cropTool: Tool = {
  id: "crop", group: "crop", label: "Crop", icon: "crop", key: "C",
  options: [
    { key: "ratio", label: "Ratio", kind: "choice", default: "free", options: [{ value: "free", label: "Ratio" }, { value: "original", label: "Original ratio" }, { value: "1:1", label: "1 : 1 (Square)" }, { value: "4:5", label: "4 : 5 (8 : 10)" }, { value: "5:7", label: "5 : 7" }, { value: "2:3", label: "2 : 3 (4 : 6)" }, { value: "3:2", label: "3 : 2" }, { value: "16:9", label: "16 : 9" }, { value: "9:16", label: "9 : 16" }, { value: "wxh", label: "W × H × Resolution" }] },
    { key: "width", label: "W", kind: "number", unit: "px", default: 0, visible: (o) => o.ratio === "wxh" },
    { key: "height", label: "H", kind: "number", unit: "px", default: 0, visible: (o) => o.ratio === "wxh" },
    { key: "resolution", label: "Resolution", kind: "number", unit: "ppi", default: 0, visible: (o) => o.ratio === "wxh" },
    { key: "straighten", label: "Straighten", kind: "boolean", default: false },
    { key: "overlay", label: "Overlay", kind: "choice", default: "thirds", options: [{ value: "thirds", label: "Rule of Thirds" }, { value: "grid", label: "Grid" }, { value: "diagonal", label: "Diagonal" }, { value: "triangle", label: "Triangle" }, { value: "golden", label: "Golden Ratio" }, { value: "none", label: "None" }] },
    { key: "deleteCropped", label: "Delete cropped pixels", kind: "boolean", default: true },
    { key: "contentAware", label: "Content-Aware", kind: "boolean", default: false },
    methodOption,
  ],
  activate: (ctx) => { cropState(ctx); ctx.invalidate(null); },
  deactivate: (ctx) => { delete ctx.shared[CROP]; ctx.invalidate(null); },
  cursor: (ctx, p) => {
    if (!p) return "crosshair";
    if (ctx.options.straighten) return "crosshair";
    const h = cropHit(cropState(ctx), p.x, p.y, ctx.zoom);
    return h === "move" ? "move" : h === "rotate" ? "rotate" : h === "n" || h === "s" ? "resize-ns" : h === "e" || h === "w" ? "resize-ew" : h === "nw" || h === "se" ? "resize-nwse" : "resize-nesw";
  },
  down: (ctx, p) => {
    const s = cropState(ctx);
    if (ctx.options.straighten || p.ctrl || p.meta) { s.line = [p.x, p.y, p.x, p.y]; s.drag = { h: "line", start: [p.x, p.y], rect: { ...s.rect }, angle: s.angle }; return; }
    const h = cropHit(s, p.x, p.y, ctx.zoom);
    s.drag = { h, start: [p.x, p.y], rect: { ...s.rect }, angle: s.angle };
  },
  move: (ctx, p) => {
    const s = cropState(ctx), d = s.drag;
    if (!d) return;
    if (d.h === "line") { s.line = [d.start[0], d.start[1], p.x, p.y]; ctx.invalidate(null); return; }
    if (d.h === "rotate") {
      const r = d.rect, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      let a = d.angle + ((Math.atan2(p.y - cy, p.x - cx) - Math.atan2(d.start[1] - cy, d.start[0] - cx)) * 180) / Math.PI;
      if (p.shift) a = Math.round(a / 15) * 15;
      s.angle = a;
    } else if (d.h === "move") {
      s.rect = { ...d.rect, x: d.rect.x + p.x - d.start[0], y: d.rect.y + p.y - d.start[1] };
    } else {
      // resize in the box's own frame, the opposite side fixed
      const tmp: CropState = { rect: d.rect, angle: d.angle, drag: null, line: null };
      const [u, v] = cropLocal(tmp, p.x, p.y), [hu, hv] = CROP_HANDLES[d.h]!;
      let x0 = 0, y0 = 0, x1 = d.rect.w, y1 = d.rect.h;
      if (hu === 0) x0 = Math.min(u, x1 - 1); else if (hu === 1) x1 = Math.max(u, x0 + 1);
      if (hv === 0) y0 = Math.min(v, y1 - 1); else if (hv === 1) y1 = Math.max(v, y0 + 1);
      const ratio = cropRatio(ctx) ?? (p.shift ? d.rect.w / d.rect.h : null);
      if (ratio) {
        if (hv === 0.5) { const nh = (x1 - x0) / ratio, c = (y0 + y1) / 2; y0 = c - nh / 2; y1 = c + nh / 2; }
        else { const nw = (y1 - y0) * ratio; if (hu === 0) x0 = x1 - nw; else if (hu === 1) x1 = x0 + nw; else { const c = (x0 + x1) / 2; x0 = c - nw / 2; x1 = c + nw / 2; } }
      }
      // back to a document rectangle whose center is the new local center
      const [ncx, ncy] = cropPoint(tmp, (x0 + x1) / 2, (y0 + y1) / 2), w = x1 - x0, h = y1 - y0;
      s.rect = { x: ncx - w / 2, y: ncy - h / 2, w, h };
    }
    ctx.invalidate(null);
  },
  up: (ctx) => {
    const s = cropState(ctx), d = s.drag;
    s.drag = null;
    if (d?.h === "line" && s.line) {
      const [x1, y1, x2, y2] = s.line;
      if (Math.hypot(x2 - x1, y2 - y1) > 2) s.angle = -straightenAngle(x1, y1, x2, y2);
      s.line = null;
      ctx.invalidate(null);
    }
  },
  key_: (ctx, e) => {
    if (e.type !== "down") return false;
    if (e.key === "Enter") { cropTool.commit!(ctx); return true; }
    if (e.key === "Escape") { cropTool.cancel!(ctx); return true; }
    return false;
  },
  commit: (ctx) => {
    const s = cropState(ctx), o = ctx.options, wxh = o.ratio === "wxh";
    const r = { x: Math.round(s.rect.x), y: Math.round(s.rect.y), w: Math.max(1, Math.round(s.rect.w)), h: Math.max(1, Math.round(s.rect.h)) };
    const exposed = crop(ctx.doc, r, {
      angle: s.angle, deleteCropped: o.deleteCropped !== false, method: o.method as ResampleMethod | undefined,
      width: wxh && Number(o.width) > 0 ? Number(o.width) : undefined, height: wxh && Number(o.height) > 0 ? Number(o.height) : undefined,
      dpi: wxh && Number(o.resolution) > 0 ? Number(o.resolution) : undefined, color: ctx.bg,
    });
    const fill = ctx.shared.fill as { contentAware?: ((doc: ImageDocument, area: Mask) => void) | undefined } | undefined;
    if (exposed && o.contentAware) fill?.contentAware?.(ctx.doc, exposed);
    delete ctx.shared[CROP];
    cropState(ctx);
    ctx.invalidate(null);
  },
  cancel: (ctx) => { delete ctx.shared[CROP]; cropState(ctx); ctx.invalidate(null); },
  pending: (ctx) => { const s = ctx.shared[CROP] as CropState | undefined; return !!s && (s.angle !== 0 || s.rect.x !== 0 || s.rect.y !== 0 || s.rect.w !== ctx.doc.width || s.rect.h !== ctx.doc.height); },
  overlay: (ctx) => {
    const s = cropState(ctx), q = [cropPoint(s, 0, 0), cropPoint(s, s.rect.w, 0), cropPoint(s, s.rect.w, s.rect.h), cropPoint(s, 0, s.rect.h)];
    const out: OverlayShape[] = [{ type: "polyline", points: q.map((p) => [p[0], p[1]] as [number, number]), closed: true, color: "#fff" }];
    out.push(...cropGrid(s, String(ctx.options.overlay ?? "thirds")));
    for (const [id, [u, v]] of Object.entries(CROP_HANDLES)) { const [x, y] = cropPoint(s, u * s.rect.w, v * s.rect.h); out.push({ type: "handle", x, y, id, shape: "square" }); }
    if (s.line) out.push({ type: "line", x1: s.line[0], y1: s.line[1], x2: s.line[2], y2: s.line[3], color: "#fff", width: 1 });
    out.push({ type: "label", x: q[2]![0], y: q[2]![1], text: `${Math.round(s.rect.w)} × ${Math.round(s.rect.h)}${s.angle ? ` · ${Math.round(s.angle * 10) / 10}°` : ""}` });
    return out;
  },
};

// ——— perspective crop ———

interface PcState { quad: Quad | null; drag: { corner: number; start: Pt; quad: Quad | null } | null }
const PC = "perspectiveCrop";
const pcState = (ctx: ToolContext): PcState => (ctx.shared[PC] as PcState | undefined) ?? (ctx.shared[PC] = { quad: null, drag: null }) as PcState;

/** The Perspective Crop tool: place four corners over a slanted rectangle and crop it into an upright picture. */
export const perspectiveCropTool: Tool = {
  id: "perspective-crop", group: "crop", label: "Perspective Crop", icon: "perspective-crop", key: "C",
  options: [
    { key: "width", label: "W", kind: "number", unit: "px", default: 0 },
    { key: "height", label: "H", kind: "number", unit: "px", default: 0 },
    { key: "resolution", label: "Resolution", kind: "number", unit: "ppi", default: 0 },
    { key: "grid", label: "Show grid", kind: "boolean", default: true },
    methodOption,
  ],
  deactivate: (ctx) => { delete ctx.shared[PC]; },
  cursor: () => "crosshair",
  down: (ctx, p) => {
    const s = pcState(ctx), r = 8 / ctx.zoom;
    const i = s.quad ? s.quad.findIndex((c) => Math.hypot(c[0] - p.x, c[1] - p.y) <= r) : -1;
    s.drag = { corner: i, start: [p.x, p.y], quad: s.quad ? (s.quad.map((c) => [c[0], c[1]]) as Quad) : null };
  },
  move: (ctx, p) => {
    const s = pcState(ctx), d = s.drag;
    if (!d) return;
    if (d.corner >= 0 && d.quad) { const q = d.quad.map((c) => [c[0], c[1]]) as Quad; q[d.corner] = [p.x, p.y]; s.quad = q; }
    else if (!d.quad) { const [x0, y0] = d.start; s.quad = [[Math.min(x0, p.x), Math.min(y0, p.y)], [Math.max(x0, p.x), Math.min(y0, p.y)], [Math.max(x0, p.x), Math.max(y0, p.y)], [Math.min(x0, p.x), Math.max(y0, p.y)]]; }
    else { const dx = p.x - d.start[0], dy = p.y - d.start[1]; s.quad = d.quad.map((c) => [c[0] + dx, c[1] + dy]) as Quad; }
    ctx.invalidate(null);
  },
  up: (ctx) => { pcState(ctx).drag = null; },
  key_: (ctx, e) => {
    if (e.type !== "down") return false;
    if (e.key === "Enter") { perspectiveCropTool.commit!(ctx); return true; }
    if (e.key === "Escape") { perspectiveCropTool.cancel!(ctx); return true; }
    return false;
  },
  commit: (ctx) => {
    const s = pcState(ctx), o = ctx.options;
    if (!s.quad) return;
    perspectiveCrop(ctx.doc, s.quad, { width: Number(o.width) > 0 ? Number(o.width) : undefined, height: Number(o.height) > 0 ? Number(o.height) : undefined, dpi: Number(o.resolution) > 0 ? Number(o.resolution) : undefined, method: o.method as ResampleMethod | undefined });
    delete ctx.shared[PC];
    ctx.invalidate(null);
  },
  cancel: (ctx) => { delete ctx.shared[PC]; ctx.invalidate(null); },
  pending: (ctx) => !!(ctx.shared[PC] as PcState | undefined)?.quad,
  overlay: (ctx) => {
    const s = pcState(ctx);
    if (!s.quad) return [];
    const out: OverlayShape[] = [{ type: "polyline", points: s.quad.map((p) => [p[0], p[1]] as [number, number]), closed: true }];
    const H = quadToQuad([[0, 0], [1, 0], [1, 1], [0, 1]], s.quad);
    if (H && ctx.options.grid !== false) for (let i = 1; i < 6; i++) {
      const a = apply(H, i / 6, 0), b = apply(H, i / 6, 1), c = apply(H, 0, i / 6), d = apply(H, 1, i / 6);
      out.push({ type: "line", x1: a[0], y1: a[1], x2: b[0], y2: b[1], dash: true }, { type: "line", x1: c[0], y1: c[1], x2: d[0], y2: d[1], dash: true });
    }
    s.quad.forEach((p, i) => out.push({ type: "handle", x: p[0], y: p[1], id: `c${i}`, shape: "square" }));
    return out;
  },
};

// ——— puppet warp ———

interface PuppetSession { pw: PuppetWarp; layerId: string; result: TiledRaster | null; drag: { pin: string; rotate: boolean; start: Pt; angle0: number } | null }
const PUP = "puppet";
const pup = (ctx: ToolContext): PuppetSession | null => (ctx.shared[PUP] as PuppetSession | undefined) ?? null;

function ensurePuppet(ctx: ToolContext): PuppetSession | null {
  let s = pup(ctx);
  if (s) return s;
  const l = ctx.doc.active;
  if (!l || l.kind !== "pixel" || l.locks.pixels) { ctx.announce("Puppet warp works on a pixel layer"); return null; }
  const pw = PuppetWarp.create(l.raster, { density: ctx.options.density as PuppetDensity | undefined, expansion: Number(ctx.options.expansion ?? 2), mode: ctx.options.mode as PuppetMode | undefined });
  if (!pw) { ctx.announce("The layer is empty"); return null; }
  pw.showMesh = ctx.options.showMesh !== false;
  s = { pw, layerId: l.id, result: null, drag: null };
  ctx.shared[PUP] = s;
  const sess = s;
  ctx.shared.renderOptions = { override: new Map([[l.id, (r: Rect) => (sess.result ??= sess.pw.render()).read(r.x, r.y, r.w, r.h)]]) };
  ctx.invalidate(null);
  return s;
}
const endPuppet = (ctx: ToolContext): void => { delete ctx.shared[PUP]; delete ctx.shared.renderOptions; ctx.invalidate(null); };

/** The Puppet Warp tool: pin points on the image and drag them to bend it with a deformation mesh. */
export const puppetTool: Tool = {
  id: "puppet-warp", group: "transform", label: "Puppet Warp", icon: "puppet",
  options: [
    { key: "mode", label: "Mode", kind: "choice", default: "normal", options: [{ value: "rigid", label: "Rigid" }, { value: "normal", label: "Normal" }, { value: "distort", label: "Distort" }] },
    { key: "density", label: "Density", kind: "choice", default: "normal", options: [{ value: "fewer", label: "Fewer Points" }, { value: "normal", label: "Normal" }, { value: "more", label: "More Points" }] },
    { key: "expansion", label: "Expansion", kind: "number", unit: "px", min: -50, max: 100, default: 2 },
    { key: "showMesh", label: "Show Mesh", kind: "boolean", default: true },
  ],
  activate: (ctx) => { ensurePuppet(ctx); },
  deactivate: (ctx) => { if (pup(ctx)) puppetTool.commit!(ctx); },
  cursor: (ctx, p) => { const s = pup(ctx); return s && p && s.pw.pinAt(p.x, p.y, 8 / ctx.zoom) ? (p.alt ? "pen-remove" : "move") : "pen-add"; },
  down: (ctx, p) => {
    const s = ensurePuppet(ctx);
    if (!s) return;
    const pin = s.pw.pinAt(p.x, p.y, 8 / ctx.zoom);
    if (pin && p.alt) { s.pw.removePin(pin.id); s.result = null; ctx.invalidate(null); return; }
    const target = pin ?? s.pw.addPin(p.x, p.y);
    if (!target) return;
    s.pw.activePin = target.id;
    s.drag = { pin: target.id, rotate: !!pin && p.shift, start: [p.x, p.y], angle0: target.angle };
    ctx.invalidate(null);
  },
  move: (ctx, p) => {
    const s = pup(ctx), d = s?.drag;
    if (!s || !d) return;
    const pin = s.pw.pin(d.pin)!;
    if (d.rotate) s.pw.rotatePin(d.pin, d.angle0 + Math.atan2(p.y - pin.y, p.x - pin.x) - Math.atan2(d.start[1] - pin.y, d.start[0] - pin.x));
    else s.pw.movePin(d.pin, p.x, p.y);
    s.result = null;
    ctx.invalidate(null);
  },
  up: (ctx) => { const s = pup(ctx); if (s) s.drag = null; },
  key_: (ctx, e) => {
    const s = pup(ctx);
    if (e.type !== "down" || !s) return false;
    if (e.key === "Enter") { puppetTool.commit!(ctx); return true; }
    if (e.key === "Escape") { puppetTool.cancel!(ctx); return true; }
    if ((e.key === "Delete" || e.key === "Backspace") && s.pw.activePin) { s.pw.removePin(s.pw.activePin); s.result = null; ctx.invalidate(null); return true; }
    if ((e.key === "]" || e.key === "[") && s.pw.activePin) { s.pw.setDepth(s.pw.activePin, e.key === "]" ? "forward" : "backward"); s.result = null; ctx.invalidate(null); return true; }
    return false;
  },
  commit: (ctx) => {
    const s = pup(ctx);
    if (!s) return;
    const l = ctx.doc.find(s.layerId);
    if (l && l.kind === "pixel" && s.pw.pins.some((p) => p.x !== p.x0 || p.y !== p.y0 || p.angle)) {
      const out = s.result ?? s.pw.render();
      ctx.doc.change("Puppet Warp", () => replaceRaster(l.raster, out), "transform");
    }
    endPuppet(ctx);
  },
  cancel: (ctx) => endPuppet(ctx),
  pending: (ctx) => !!pup(ctx),
  overlay: (ctx) => {
    const s = pup(ctx);
    if (!s) return [];
    const mode = ctx.options.mode as PuppetMode | undefined;
    if (mode && mode !== s.pw.mode) { s.pw.setMode(mode); s.result = null; }
    s.pw.showMesh = ctx.options.showMesh !== false;
    return s.pw.overlay();
  },
};

// ——— liquify ———

interface LiquifySession { field: LiquifyField; layerId: string; preview: TiledRaster; src: TiledRaster; last: Pt | null }
const LIQ = "liquify";
const liq = (ctx: ToolContext): LiquifySession | null => (ctx.shared[LIQ] as LiquifySession | undefined) ?? null;

function ensureLiquify(ctx: ToolContext): LiquifySession | null {
  let s = liq(ctx);
  if (s) return s;
  const l = ctx.doc.active;
  if (!l || l.kind !== "pixel" || l.locks.pixels) { ctx.announce("Liquify works on a pixel layer"); return null; }
  const rect = rectUnion(ctx.doc.bounds, l.raster.tileBounds())!;
  s = { field: new LiquifyField(rect), layerId: l.id, preview: l.raster.clone(), src: l.raster, last: null };
  ctx.shared[LIQ] = s;
  const sess = s;
  ctx.shared.renderOptions = { override: new Map([[l.id, (r: Rect) => sess.preview.read(r.x, r.y, r.w, r.h)]]) };
  return s;
}
const endLiquify = (ctx: ToolContext): void => { delete ctx.shared[LIQ]; delete ctx.shared.renderOptions; ctx.invalidate(null); };

function liquifyAt(ctx: ToolContext, s: LiquifySession, p: PointerSample): void {
  const o = ctx.options, brush = (o.brush as LiquifyBrush | undefined) ?? "forward";
  const opts = { size: Number(o.size ?? 100), density: Number(o.density ?? 50), pressure: Number(o.pressure ?? 100), rate: Number(o.rate ?? 80) };
  const pr = p.pointerType === "pen" && o.stylus !== false ? p.pressure : 1;
  const from = s.last ?? [p.x, p.y];
  const dirty = s.last ? s.field.stroke(brush, from[0], from[1], p.x, p.y, opts, pr) : s.field.dab(brush, p.x, p.y, opts, 0, 0, pr);
  s.last = [p.x, p.y];
  if (dirty && brush !== "freeze" && brush !== "thaw") {
    const r = rectUnion(dirty, null)!;
    const m = Math.ceil(s.field.maxDisplacement());
    const area = { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m };
    s.preview.write(area.x, area.y, area.w, area.h, liquifyRegion(s.src, s.field, area));
    ctx.invalidate(area);
  } else ctx.invalidate(dirty);
}

/** The Liquify tool: push, twirl, pucker, bloat and reconstruct pixels by painting with a brush, with freeze masks to protect areas. */
export const liquifyTool: Tool = {
  id: "liquify", group: "transform", label: "Liquify", icon: "liquify",
  options: [
    { key: "brush", label: "Tool", kind: "choice", default: "forward", options: LIQUIFY_BRUSHES },
    { key: "size", label: "Size", kind: "number", unit: "px", min: 1, max: 15000, default: 100 },
    { key: "density", label: "Density", kind: "number", min: 0, max: 100, default: 50 },
    { key: "pressure", label: "Pressure", kind: "number", min: 1, max: 100, default: 100 },
    { key: "rate", label: "Rate", kind: "number", min: 0, max: 100, default: 80 },
    { key: "stylus", label: "Stylus pressure", kind: "boolean", default: true },
    { key: "showMask", label: "Show mask", kind: "boolean", default: true },
  ],
  activate: (ctx) => { ensureLiquify(ctx); },
  deactivate: (ctx) => { if (liq(ctx)) liquifyTool.commit!(ctx); },
  cursor: () => "brush",
  down: (ctx, p) => { const s = ensureLiquify(ctx); if (s) { s.last = null; liquifyAt(ctx, s, p); } },
  move: (ctx, p) => { const s = liq(ctx); if (s?.last) liquifyAt(ctx, s, p); },
  up: (ctx) => { const s = liq(ctx); if (s) s.last = null; },
  key_: (ctx, e) => {
    const s = liq(ctx);
    if (e.type !== "down" || !s) return false;
    if (e.key === "Enter") { liquifyTool.commit!(ctx); return true; }
    if (e.key === "Escape") { liquifyTool.cancel!(ctx); return true; }
    if (e.key === "[" || e.key === "]") { const sz = Number(ctx.options.size ?? 100); ctx.setOption("size", Math.max(1, Math.round(sz * (e.key === "]" ? 1.2 : 1 / 1.2)))); return true; }
    return false;
  },
  commit: (ctx) => {
    const s = liq(ctx);
    if (!s) return;
    const l = ctx.doc.find(s.layerId);
    if (l && l.kind === "pixel" && !s.field.isIdentity()) ctx.doc.change("Liquify", () => replaceRaster(l.raster, s.preview), "liquify");
    endLiquify(ctx);
  },
  cancel: (ctx) => endLiquify(ctx),
  pending: (ctx) => !!liq(ctx),
  overlay: (ctx) => {
    const s = liq(ctx);
    if (!s) return [];
    return [{ type: "brush", x: s.last?.[0] ?? 0, y: s.last?.[1] ?? 0, size: Number(ctx.options.size ?? 100), hardness: Number(ctx.options.density ?? 50) / 100 }];
  },
};

/** Liquify commands for the panel: reconstruct all (amount 0–1), restore all. */
export function liquifyCommand(ctx: ToolContext, cmd: "reconstruct-all" | "restore-all" | "thaw-all" | "invert-freeze", amount = 1): void {
  const s = liq(ctx);
  if (!s) return;
  if (cmd === "reconstruct-all") s.field.reconstructAll(amount);
  else if (cmd === "restore-all") s.field.restoreAll();
  else if (cmd === "thaw-all") s.field.thawAll();
  else s.field.invertFreeze();
  if (cmd === "reconstruct-all" || cmd === "restore-all") {
    const r = s.field.rect;
    s.preview = s.field.isIdentity() ? s.src.clone() : s.preview;
    if (!s.field.isIdentity()) s.preview.write(r.x, r.y, r.w, r.h, liquifyRegion(s.src, s.field, r));
    ctx.invalidate(null);
  }
}

/** Register the geometric tools. Returns a remover. */
export function installTransformTools(): () => void {
  return registerTool(transformTool, cropTool, perspectiveCropTool, puppetTool, liquifyTool);
}
