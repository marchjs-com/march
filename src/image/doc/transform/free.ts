// Free transform (Ctrl+T): a bounding box with eight handles, rotation outside the corners and a reference point
// (nine positions or anywhere). Scale (corners keep proportions by default, Shift toggles; Alt scales about the
// reference point), rotate (Shift: 15° steps), skew (Ctrl / Ctrl+Alt on a side), distort (Ctrl on a corner),
// perspective (Ctrl+Alt+Shift on a corner), flips, 90° / 180° turns, numeric fields and warp. The live preview is
// overlay shapes (the content as an image with its matrix, the box, the handles); Enter commits one history step,
// Escape cancels (nothing in the document changed until then).
//
// Targets: pixel layers, a selection on a pixel layer (the selected pixels float: cut, transform, paste back; the
// selection follows), a layer mask, a vector mask or shape path (the path is transformed, not pixels), smart objects
// (their placement matrix changes; the source is never resampled), text (its placement matrix) and several layers.

import type { ImageDocument } from "../document.ts";
import { hasRaster, isContainer, walk, type Layer, type PixelLayer, type RGBA } from "../layers.ts";
import { clonePath, pathBounds, type PathData } from "../paths.ts";
import { Mask, TiledRaster, rectIntersect, rectUnion, type Rect } from "../tiles.ts";
import type { RenderOptions } from "../composite.ts";
import type { OverlayShape, ToolCursor } from "../tools/tool.ts";
import type { Step } from "../history.ts";
import { mapLayer, mapPath } from "./geometry.ts";
import {
  apply, boundsOf, chain, compose, decompose, identity, invert, isIdentity, mapRect, quadToQuad, rotate, scale, tidy, translate,
  type Mat3, type Numeric, type Pt, type Quad,
} from "./matrix.ts";
import { replaceRaster, sampleRect, rasterSource, fromPremul, transformMask, transformRaster, type ResampleMethod } from "./resample.ts";
import { clamp } from "../../../core/util.ts";
import {
  dragMeshSurface, evalMesh, meshHandles, moveMeshPoint, renderWarp, setWarpPreset, splitMesh, warpMap, warpState,
  type WarpState, type WarpStyle,
} from "./warp.ts";

/** What a free transform changes. @tr Serbest dönüşümün hedefi. */
export type TransformTarget = "auto" | "layers" | "selection" | "mask" | "vector";
/** Edit › Transform submenu modes (free = modifiers decide). */
export type TransformMode = "free" | "scale" | "rotate" | "skew" | "distort" | "perspective" | "warp";
export type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "move" | "rotate" | "ref" | "surface" | `mesh:${number}`;
export interface Mods { shift?: boolean | undefined; alt?: boolean | undefined; ctrl?: boolean | undefined; meta?: boolean | undefined }

export interface BeginOptions {
  target?: TransformTarget | undefined;
  /** Layers to transform (default: the selected layers). */
  ids?: string[] | undefined;
  method?: ResampleMethod | undefined;
  /** The color left behind when a selection floats off the background layer. */
  background?: RGBA | undefined;
}

interface Item { layer: Layer; content: boolean; mask: boolean; vector: boolean }
interface Preview { pixels: Float32Array; width: number; height: number; rect: Rect; k: number }

const HANDLE_UV: Record<string, Pt> = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] };
const OPPOSITE: Record<string, string> = { nw: "se", n: "s", ne: "sw", e: "w", se: "nw", s: "n", sw: "ne", w: "e" };
const CORNERS = ["nw", "ne", "se", "sw"];
const deg = Math.PI / 180;

/** The last committed transform (Transform Again). */
export const lastTransform: { matrix: Mat3 | null; warp: WarpState | null } = { matrix: null, warp: null };

/** Bounds of a mask's content (values different from its outside value). */
export function maskContentBounds(m: Mask): Rect | null {
  if (!m.outside) return m.bounds();
  const { width: w, height: h, data } = m;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[y * w + x] !== m.outside) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** The layers a command acts on: the selected ones, groups expanded to their contents. */
export function targetLayers(doc: ImageDocument, ids?: string[]): Layer[] {
  const out: Layer[] = [], seen = new Set<string>();
  for (const id of ids ?? (doc.selected.length ? doc.selected : doc.activeId ? [doc.activeId] : [])) {
    const l = doc.find(id);
    if (!l) continue;
    for (const [x] of walk([l])) if (!isContainer(x) && !seen.has(x.id)) { seen.add(x.id); out.push(x); }
  }
  return out;
}

/** Bounds of a layer's content in document pixels (pixels, path, smart placement, or its masks). */
export function layerBounds(doc: ImageDocument, l: Layer): Rect | null {
  if (l.kind === "shape") return pathBounds(l.path) ?? l.raster.bounds();
  if (l.kind === "smart") return boundsOf(mapRect(l.matrix, { x: 0, y: 0, w: l.source.width, h: l.source.height }));
  if (hasRaster(l)) return l.raster.bounds();
  if (l.mask) return maskContentBounds(l.mask.mask);
  if (l.vectorMask) return pathBounds(l.vectorMask.path);
  return l.kind === "fill" ? doc.bounds : null;
}

/** An interactive free transform session. */
export class FreeTransform {
  doc: ImageDocument;
  items: Item[] = [];
  /** The untransformed bounds (document pixels). */
  box: Rect;
  /** Source document pixels → transformed document pixels. */
  matrix: Mat3 = identity();
  /** Reference point in source space and its 3×3 position (null = moved freely). */
  ref: Pt;
  refIndex: number | null = 4;
  method: ResampleMethod;
  mode: TransformMode = "free";
  target: Exclude<TransformTarget, "auto">;
  /** Floating selection: the layer it came from and the selection mask. */
  float: { layer: PixelLayer; sel: Mask; fill: RGBA | null } | null = null;
  warp: WarpState | null = null;
  /** Corners keep proportions without Shift (the modern default); false = the legacy behavior. */
  proportional = true;
  private drag: { h: HandleId; start: Pt; M0: Mat3; warp0: WarpState | null; uv?: Pt | undefined } | null = null;
  private previews: Preview[] | null = null;

  private constructor(doc: ImageDocument, box: Rect, target: Exclude<TransformTarget, "auto">, method: ResampleMethod) {
    this.doc = doc; this.box = box; this.target = target; this.method = method;
    this.ref = [box.x + box.w / 2, box.y + box.h / 2];
  }

  /** Start a free transform on the document's current target; null when there is nothing to transform. */
  static begin(doc: ImageDocument, o: BeginOptions = {}): FreeTransform | null {
    const method = o.method ?? "bicubic";
    const active = doc.active;
    let target = o.target ?? "auto";
    if (target === "auto") target = doc.selection && active?.kind === "pixel" ? "selection" : "layers";
    if (target === "selection") {
      if (!doc.selection || active?.kind !== "pixel" || active.locks.pixels) return null;
      const sb = doc.selection.bounds(), lb = active.raster.tileBounds();
      const box = sb && lb ? rectIntersect(sb, lb) : null;
      if (!box) return null;
      const t = new FreeTransform(doc, box, "selection", method);
      t.items = [{ layer: active, content: true, mask: false, vector: false }];
      t.float = { layer: active, sel: doc.selection, fill: doc.isBackground(active) ? o.background ?? [1, 1, 1, 1] : null };
      return t;
    }
    if (target === "mask") {
      if (!active?.mask) return null;
      const box = maskContentBounds(active.mask.mask) ?? doc.bounds;
      const t = new FreeTransform(doc, box, "mask", method);
      t.items = [{ layer: active, content: false, mask: true, vector: false }];
      return t;
    }
    if (target === "vector") {
      if (!active) return null;
      const path = active.vectorMask?.path ?? (active.kind === "shape" ? active.path : null);
      const box = path ? pathBounds(path) : null;
      if (!box || box.w <= 0 || box.h <= 0) return null;
      const t = new FreeTransform(doc, box, "vector", method);
      t.items = [{ layer: active, content: !active.vectorMask && active.kind === "shape", mask: false, vector: !!active.vectorMask }];
      return t;
    }
    const layers = targetLayers(doc, o.ids).filter((l) => !l.locks.position && !doc.isBackground(l));
    let box: Rect | null = null;
    const items: Item[] = [];
    for (const l of layers) {
      const b = layerBounds(doc, l);
      if (!b || b.w <= 0 || b.h <= 0) continue;
      box = rectUnion(box, b);
      items.push({ layer: l, content: !l.locks.pixels, mask: true, vector: true });
    }
    if (!box || !items.length) return null;
    const t = new FreeTransform(doc, box, "layers", method);
    t.items = items;
    return t;
  }

  // ——— geometry ———

  /** The transformed box corners (tl, tr, br, bl). */
  quad(): Quad { return mapRect(this.matrix, this.box); }
  private srcPoint(u: number, v: number): Pt { return [this.box.x + u * this.box.w, this.box.y + v * this.box.h]; }
  /** Reference point in document space. */
  refPoint(): Pt { return apply(this.matrix, this.ref[0], this.ref[1]); }

  handles(): { id: HandleId; x: number; y: number }[] {
    if (this.warp) return meshHandles(this.warp.mesh).map((h) => ({ id: `mesh:${h.index}` as HandleId, x: h.x, y: h.y }));
    const out: { id: HandleId; x: number; y: number }[] = [];
    for (const [id, [u, v]] of Object.entries(HANDLE_UV)) { const [x, y] = apply(this.matrix, ...this.srcPoint(u, v)); out.push({ id: id as HandleId, x, y }); }
    return out;
  }

  /** What is under a document point (handle sizes in screen pixels / zoom). */
  hit(x: number, y: number, zoom = 1): HandleId {
    const r = 7 / zoom;
    if (this.warp) {
      let best: HandleId | null = null, bd = r;
      for (const h of this.handles()) { const d = Math.hypot(h.x - x, h.y - y); if (d <= bd) { bd = d; best = h.id; } }
      return best ?? "surface";
    }
    const [rx, ry] = this.refPoint();
    if (Math.hypot(rx - x, ry - y) <= r) return "ref";
    let best: HandleId | null = null, bd = r;
    for (const h of this.handles()) { const d = Math.hypot(h.x - x, h.y - y); if (d <= bd) { bd = d; best = h.id; } }
    if (best) return best;
    return this.inside(x, y) ? "move" : "rotate";
  }

  inside(x: number, y: number): boolean {
    const q = this.quad();
    let c = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const [xi, yi] = q[i]!, [xj, yj] = q[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  cursor(h: HandleId | null, mods: Mods = {}): ToolCursor {
    if (!h) return "default";
    if (h === "move" || h === "surface" || h.startsWith("mesh:")) return "move";
    if (h === "rotate") return "rotate";
    if (h === "ref") return "crosshair";
    if (this.mode === "rotate") return "rotate";
    if (mods.ctrl || mods.meta) return "pointer";
    // the screen direction of the handle decides the resize arrow
    const [cx, cy] = apply(this.matrix, this.box.x + this.box.w / 2, this.box.y + this.box.h / 2);
    const [hx, hy] = apply(this.matrix, ...this.srcPoint(...HANDLE_UV[h]!));
    const a = ((Math.atan2(hy - cy, hx - cx) / deg) + 360 + 22.5) % 180;
    return a < 45 ? "resize-ew" : a < 90 ? "resize-nwse" : a < 135 ? "resize-ns" : "resize-nesw";
  }

  // ——— dragging ———

  down(x: number, y: number, mods: Mods = {}, zoom = 1): HandleId {
    const h = this.hit(x, y, zoom);
    this.drag = { h, start: [x, y], M0: this.matrix.slice(), warp0: this.warp };
    if (h === "surface" && this.warp) this.drag.uv = this.meshUV(x, y);
    void mods;
    return h;
  }

  /** Normalized mesh coordinates under a document point (searched on the rendered surface). */
  private meshUV(x: number, y: number): Pt | undefined {
    if (!this.warp) return undefined;
    let best: Pt | undefined, bd = Infinity;
    const N = 24;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const o = evalMesh(this.warp.mesh, i / N, j / N), d = Math.hypot(o[0] - x, o[1] - y);
      if (d < bd) { bd = d; best = [i / N, j / N]; }
    }
    return best;
  }

  move(x: number, y: number, mods: Mods = {}): void {
    const d = this.drag;
    if (!d) return;
    const ctrl = !!(mods.ctrl || mods.meta), alt = !!mods.alt, shift = !!mods.shift;
    const [sx0, sy0] = d.start;
    if (this.warp && d.warp0) {
      if (d.h.startsWith("mesh:")) {
        const idx = Number(d.h.slice(5)), p0 = meshHandles(d.warp0.mesh)[idx]!;
        this.warp = { ...d.warp0, preset: null, mesh: moveMeshPoint(d.warp0.mesh, idx, p0.x + x - sx0, p0.y + y - sy0) };
      } else if (d.uv) this.warp = { ...d.warp0, preset: null, mesh: dragMeshSurface(d.warp0.mesh, d.uv[0], d.uv[1], x - sx0, y - sy0) };
      return;
    }
    const M0 = d.M0, inv0 = invert(M0) ?? identity();
    const P = apply(inv0, x, y), S = apply(inv0, sx0, sy0);
    const h = d.h;
    if (h === "ref") { this.ref = P; this.refIndex = null; return; }
    if (h === "move") {
      let dx = x - sx0, dy = y - sy0;
      if (shift) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      this.matrix = chain(translate(dx, dy), M0);
      return;
    }
    const mode = this.mode;
    const corner = CORNERS.includes(h), edge = !corner && h in HANDLE_UV;
    if (h === "rotate" || mode === "rotate") {
      const [cx, cy] = apply(M0, this.ref[0], this.ref[1]);
      let t = Math.atan2(y - cy, x - cx) - Math.atan2(sy0 - cy, sx0 - cx);
      if (shift) {
        const a0 = decompose(M0, this.ref[0], this.ref[1]).angle * deg;
        t = Math.round((a0 + t) / (15 * deg)) * 15 * deg - a0;
      }
      this.matrix = tidy(chain(translate(cx, cy), rotate(t), translate(-cx, -cy), M0));
      return;
    }
    if (corner && (mode === "distort" || (mode === "free" && ctrl && !(alt && shift)))) {
      const q = mapRect(M0, this.box), i = CORNERS.indexOf(h);
      q[i] = [q[i]![0] + x - sx0, q[i]![1] + y - sy0];
      this.matrix = quadToQuad(mapRect(identity(), this.box), q) ?? M0;
      return;
    }
    if (corner && (mode === "perspective" || (mode === "free" && ctrl && alt && shift))) {
      // move the corner along one side and its partner on that side the opposite way (in the box's own frame)
      const i = CORNERS.indexOf(h), q = mapRect(identity(), this.box);
      const du = P[0] - S[0], dv = P[1] - S[1];
      if (Math.abs(du) >= Math.abs(dv)) { const j = [1, 0, 3, 2][i]!; q[i] = [q[i]![0] + du, q[i]![1]]; q[j] = [q[j]![0] - du, q[j]![1]]; }
      else { const j = [3, 2, 1, 0][i]!; q[i] = [q[i]![0], q[i]![1] + dv]; q[j] = [q[j]![0], q[j]![1] - dv]; }
      const H = quadToQuad(mapRect(identity(), this.box), q);
      if (H) this.matrix = chain(M0, H);
      return;
    }
    if (edge && (mode === "skew" || mode === "distort" || (mode === "free" && ctrl))) {
      const [hu, hv] = HANDLE_UV[h]!;
      const H = this.srcPoint(hu, hv), A = alt ? this.srcPoint(0.5, 0.5) : this.srcPoint(...HANDLE_UV[OPPOSITE[h]!]!);
      let K: Mat3;
      if (h === "n" || h === "s") K = [1, (P[0] - S[0]) / (H[1] - A[1] || 1), 0, 0, 1, 0, 0, 0, 1];
      else K = [1, 0, 0, (P[1] - S[1]) / (H[0] - A[0] || 1), 1, 0, 0, 0, 1];
      this.matrix = chain(M0, translate(A[0], A[1]), K, translate(-A[0], -A[1]));
      return;
    }
    if (corner || edge) {
      // scale in the box's own frame about the opposite handle (Alt: the reference point)
      const [hu, hv] = HANDLE_UV[h]!;
      const H = this.srcPoint(hu, hv), A = alt ? this.ref : this.srcPoint(...HANDLE_UV[OPPOSITE[h]!]!);
      let kx = h === "n" || h === "s" ? 1 : (P[0] - A[0]) / (H[0] - A[0] || 1);
      let ky = h === "e" || h === "w" ? 1 : (P[1] - A[1]) / (H[1] - A[1] || 1);
      const keep = corner ? this.proportional !== shift : shift;
      if (keep) {
        if (corner) {
          const vx = H[0] - A[0], vy = H[1] - A[1], l2 = vx * vx + vy * vy || 1;
          kx = ky = ((P[0] - A[0]) * vx + (P[1] - A[1]) * vy) / l2;
        } else if (h === "n" || h === "s") kx = ky; else ky = kx;
      }
      this.matrix = tidy(chain(M0, translate(A[0], A[1]), scale(kx, ky), translate(-A[0], -A[1])));
    }
  }

  up(): void { this.drag = null; }
  get dragging(): boolean { return !!this.drag; }

  // ——— commands ———

  /** Put the reference point on one of nine box positions (0 = top left … 4 = center … 8 = bottom right). */
  setRefIndex(i: number): void {
    this.refIndex = Math.max(0, Math.min(8, Math.round(i)));
    this.ref = this.srcPoint((this.refIndex % 3) / 2, Math.floor(this.refIndex / 3) / 2);
  }

  /** Flip horizontally / vertically across the reference point (in the box's own frame). */
  flip(axis: "h" | "v"): void {
    const [x, y] = this.ref;
    this.matrix = tidy(chain(this.matrix, translate(x, y), scale(axis === "h" ? -1 : 1, axis === "v" ? -1 : 1), translate(-x, -y)));
  }

  /** Turn by 90° steps about the reference point (1 = clockwise, −1 = counterclockwise, 2 = 180°). */
  rotate90(turns: number): void {
    const [cx, cy] = this.refPoint();
    this.matrix = tidy(chain(translate(cx, cy), rotate((turns * Math.PI) / 2), translate(-cx, -cy), this.matrix));
  }

  /** The options-bar fields: reference point position, W / H %, angle, horizontal skew (degrees). */
  numeric(): Numeric { return decompose(this.matrix, this.ref[0], this.ref[1]); }
  setNumeric(n: Partial<Numeric>): void {
    this.matrix = tidy(compose({ ...this.numeric(), ...n }, this.ref[0], this.ref[1]));
  }

  /** Switch mode (Edit › Transform › …); warp starts from the current transform. */
  setMode(mode: TransformMode): void {
    this.mode = mode;
    if (mode === "warp" && !this.warp) this.warp = warpState(this.box, isIdentity(this.matrix) ? null : this.matrix);
    if (mode !== "warp") this.warp = null;
  }

  /** Warp options: a preset style with bend / distortions, or a grid split. */
  setWarpStyle(style: WarpStyle, bend = 50, h = 0, v = 0, vertical = false): void {
    if (!this.warp) this.setMode("warp");
    this.warp = setWarpPreset(this.warp!, style, bend, h, v, vertical);
  }
  splitWarp(cols: number, rows: number = cols): void {
    if (!this.warp) this.setMode("warp");
    this.warp = { ...this.warp!, preset: null, mesh: splitMesh(this.warp!.mesh, cols, rows) };
  }

  // ——— preview ———

  /** Render options for the canvas under the preview: the transformed layers are left out (the selection's hole cut). */
  renderOptions(): RenderOptions {
    const exclude = new Set<string>(), override = new Map<string, (r: Rect) => Float32Array>();
    if (this.float) {
      const { layer, sel, fill } = this.float;
      override.set(layer.id, (r) => cutRegion(layer.raster, sel, r, fill));
    } else if (this.target === "layers") for (const it of this.items) if (it.content) exclude.add(it.layer.id);
    return { exclude, override };
  }

  private buildPreviews(): Preview[] {
    const out: Preview[] = [];
    const b = this.box, k = Math.min(1, 2048 / Math.max(b.w, b.h));
    const w = Math.max(1, Math.round(b.w * k)), h = Math.max(1, Math.round(b.h * k));
    const read = (r: TiledRaster): Float32Array => {
      const src = rasterSource(r, { x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 });
      const inv: Mat3 = [1 / k, 0, b.x, 0, 1 / k, b.y, 0, 0, 1];
      return fromPremul(sampleRect(src, inv, { x: 0, y: 0, w, h }, k < 1 ? "bilinear" : "nearest"), r.depth === 32);
    };
    if (this.float) {
      const px = read(this.float.layer.raster), sel = this.float.sel;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[(y * w + x) * 4 + 3]! *= sel.get(Math.floor(b.x + (x + 0.5) / k), Math.floor(b.y + (y + 0.5) / k)) / 255;
      out.push({ pixels: px, width: w, height: h, rect: b, k });
    } else if (this.target === "mask") {
      const m = this.items[0]!.layer.mask!.mask, px = new Float32Array(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = m.get(Math.floor(b.x + (x + 0.5) / k), Math.floor(b.y + (y + 0.5) / k)) / 255, i = (y * w + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 0.6;
      }
      out.push({ pixels: px, width: w, height: h, rect: b, k });
    } else if (this.target === "layers") {
      for (const it of this.items) if (it.content && hasRaster(it.layer)) out.push({ pixels: read(it.layer.raster), width: w, height: h, rect: b, k });
    }
    return out;
  }

  /** What the view draws: the content through the current matrix, the box, the handles and the reference point. */
  overlay(): OverlayShape[] {
    const shapes: OverlayShape[] = [];
    if (!this.warp) {
      this.previews ??= this.buildPreviews();
      for (const p of this.previews) {
        shapes.push({ type: "image", rect: p.rect, pixels: p.pixels, width: p.width, height: p.height, matrix: chain(this.matrix, translate(p.rect.x, p.rect.y), scale(1 / p.k)) });
      }
      if (this.target === "vector") {
        const l = this.items[0]!.layer, path = l.vectorMask?.path ?? (l.kind === "shape" ? l.path : null);
        if (path) shapes.push({ type: "path", path: mapPath(path, this.matrix) });
      }
      const q = this.quad();
      shapes.push({ type: "polyline", points: q.map((p) => [p[0], p[1]] as [number, number]), closed: true });
      for (const h of this.handles()) shapes.push({ type: "handle", x: h.x, y: h.y, id: h.id, shape: "square" });
      const [rx, ry] = this.refPoint();
      shapes.push({ type: "handle", x: rx, y: ry, id: "ref", shape: "circle" });
      return shapes;
    }
    // warp: the surface's grid lines, control handles with their arms
    const m = this.warp.mesh, N = 3 * Math.max(m.cols, m.rows) * 4;
    const line = (fixed: number, alongU: boolean): void => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= N; i++) { const o = evalMesh(m, alongU ? i / N : fixed, alongU ? fixed : i / N); pts.push([o[0], o[1]]); }
      shapes.push({ type: "polyline", points: pts });
    };
    for (let j = 0; j <= m.rows * 3; j++) line(j / (m.rows * 3), true);
    for (let i = 0; i <= m.cols * 3; i++) line(i / (m.cols * 3), false);
    const NU = m.cols * 3 + 1;
    for (const h of meshHandles(m)) {
      if (h.kind === "inner") continue;
      if (h.kind === "handle") {
        const i = h.index % NU, j = Math.floor(h.index / NU);
        const ai = Math.round(i / 3) * 3, aj = Math.round(j / 3) * 3, a = (aj * NU + ai) * 2;
        shapes.push({ type: "line", x1: m.points[a]!, y1: m.points[a + 1]!, x2: h.x, y2: h.y });
      }
      shapes.push({ type: "handle", x: h.x, y: h.y, id: `mesh:${h.index}`, shape: h.kind === "anchor" ? "square" : "circle" });
    }
    return shapes;
  }

  // ——— commit / cancel ———

  /** Apply as one history step (Enter). Returns the step, or null when nothing changed. */
  commit(label = this.warp ? "Warp" : "Free Transform"): Step | null {
    const M = this.matrix.slice(), warp = this.warp, doc = this.doc, method = this.method;
    if (!warp && isIdentity(M)) return null;
    const before = doc.history.index;
    doc.change(label, () => {
      if (this.float) this.commitFloat(M, warp);
      else for (const it of this.items) {
        if (warp) this.warpItem(it, warp);
        else mapLayer(doc, it.layer, M, { method, content: it.content, mask: it.mask, vector: it.vector, force: this.target !== "layers" });
      }
    }, "transform");
    lastTransform.matrix = warp ? null : M;
    lastTransform.warp = warp;
    this.previews = null;
    return doc.history.index > before ? doc.history.steps[doc.history.index - 1]! : null;
  }

  /** Throw the transform away (Escape): the document was never changed. */
  cancel(): void { this.matrix = identity(); this.warp = null; this.drag = null; this.previews = null; }

  private commitFloat(M: Mat3, warp: WarpState | null): void {
    const { layer, sel, fill } = this.float!;
    const b = this.box, r = layer.raster;
    // lift the selected pixels into a floating raster and cut the hole
    const flo = new TiledRaster(r.depth), px = r.read(b.x, b.y, b.w, b.h), cut = px.slice();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const i = (y * b.w + x) * 4, s = sel.get(b.x + x, b.y + y) / 255;
      px[i + 3]! *= s;
      if (fill) for (let c = 0; c < 4; c++) cut[i + c] = cut[i + c]! * (1 - s) + fill[c]! * s;
      else cut[i + 3]! *= 1 - s;
    }
    flo.write(b.x, b.y, b.w, b.h, px);
    r.write(b.x, b.y, b.w, b.h, cut);
    const moved = warp ? renderWarp(flo, b, warpMap(warp), { method: this.method }) : transformRaster(flo, M, { method: this.method });
    pasteOver(r, moved, layer.locks.transparency);
    // the selection follows the pixels
    let ns: Mask;
    if (warp) {
      const mr = maskToRaster(sel), out = renderWarp(mr, b, warpMap(warp));
      ns = rasterToMask(out, sel.width, sel.height);
    } else ns = transformMask(sel, M, sel.width, sel.height, "bilinear");
    this.doc.selection = ns.isEmpty() ? null : ns;
  }

  private warpItem(it: Item, warp: WarpState): void {
    const l = it.layer, map = warpMap(warp), b = this.box;
    if (it.content) {
      if (l.kind === "shape") l.path = warpPath(l.path, map);
      if (l.kind === "smart") {
        const inv = invert(l.matrix);
        if (inv) {
          const pts: number[] = [];
          for (let i = 0; i < warp.mesh.points.length; i += 2) { const p = apply(inv, warp.mesh.points[i]!, warp.mesh.points[i + 1]!); pts.push(p[0], p[1]); }
          l.warp = { cols: warp.mesh.cols, rows: warp.mesh.rows, points: pts };
        }
      }
      if (l.kind === "text" && warp.preset) l.text.warp = { style: warp.preset.style, bend: warp.preset.bend, hDistort: warp.preset.h, vDistort: warp.preset.v, vertical: !!warp.preset.vertical };
      if (hasRaster(l) && !(l.kind === "text" && !warp.preset)) replaceRaster(l.raster, renderWarp(l.raster, b, map, { method: this.method }));
    }
    if (it.mask && l.mask && (this.target === "mask" || l.mask.linked)) {
      const out = renderWarp(maskToRaster(l.mask.mask), b, map);
      l.mask = { ...l.mask, mask: rasterToMask(out, l.mask.mask.width, l.mask.mask.height, l.mask.mask.outside) };
    }
    if (it.vector && l.vectorMask && (this.target === "vector" || l.vectorMask.linked)) l.vectorMask = { ...l.vectorMask, path: warpPath(l.vectorMask.path, map) };
  }
}

/** Map a path's anchors and handles through any point map. */
export function warpPath(p: PathData, map: (x: number, y: number) => Pt): PathData {
  const q = clonePath(p);
  for (const s of q.subpaths) for (const a of s.anchors) { [a.x, a.y] = map(a.x, a.y); [a.ix, a.iy] = map(a.ix, a.iy); [a.ox, a.oy] = map(a.ox, a.oy); }
  return q;
}

/** Layer pixels over a region with the selected part cut out (or filled with the background color). */
export function cutRegion(r: TiledRaster, sel: Mask, rect: Rect, fill: RGBA | null): Float32Array {
  const px = r.read(rect.x, rect.y, rect.w, rect.h);
  for (let y = 0; y < rect.h; y++) for (let x = 0; x < rect.w; x++) {
    const i = (y * rect.w + x) * 4, s = sel.get(rect.x + x, rect.y + y) / 255;
    if (!s) continue;
    if (fill) for (let c = 0; c < 4; c++) px[i + c] = px[i + c]! * (1 - s) + fill[c]! * s;
    else px[i + 3]! *= 1 - s;
  }
  return px;
}

/** Composite `src` over `dst` (straight alpha, source-over), tile by tile; `keepAlpha` = transparency lock. */
export function pasteOver(dst: TiledRaster, src: TiledRaster, keepAlpha = false): void {
  const b = src.tileBounds();
  if (!b) return;
  for (const [k] of src.tiles) {
    const x = (Math.floor(k / 65536) - 32768) * 256 + src.ox, y = ((k % 65536) - 32768) * 256 + src.oy;
    const s = src.read(x, y, 256, 256), d = dst.read(x, y, 256, 256);
    let any = false;
    for (let i = 0; i < s.length; i += 4) {
      const sa = s[i + 3]!;
      if (sa <= 0) continue;
      any = true;
      const da = d[i + 3]!;
      if (keepAlpha) { if (da > 0) for (let c = 0; c < 3; c++) d[i + c] = s[i + c]! * sa + d[i + c]! * (1 - sa); continue; }
      const oa = sa + da * (1 - sa);
      for (let c = 0; c < 3; c++) d[i + c] = oa > 0 ? (s[i + c]! * sa + d[i + c]! * da * (1 - sa)) / oa : 0;
      d[i + 3] = oa;
    }
    if (any) dst.write(x, y, 256, 256, d);
  }
}

/** A mask as a raster (alpha = mask) so meshes can carry it; and back. */
export function maskToRaster(m: Mask): TiledRaster {
  const r = new TiledRaster(8), w = m.width, h = m.height;
  for (let y0 = 0; y0 < h; y0 += 256) for (let x0 = 0; x0 < w; x0 += 256) {
    const bw = Math.min(256, w - x0), bh = Math.min(256, h - y0), px = new Float32Array(bw * bh * 4);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = (y * bw + x) * 4; px[i] = px[i + 1] = px[i + 2] = 1; px[i + 3] = m.data[(y0 + y) * w + x0 + x]! / 255; }
    r.write(x0, y0, bw, bh, px);
  }
  return r;
}
/** Builds a mask of the given size from the alpha channel of a raster (0 to 255), with a value for the area outside it. */
export function rasterToMask(r: TiledRaster, w: number, h: number, outside = 0): Mask {
  const m = new Mask(w, h), px = r.read(0, 0, w, h);
  m.outside = outside;
  for (let i = 0; i < w * h; i++) m.data[i] = Math.round(clamp(px[i * 4 + 3]!, 0, 1) * 255);
  return m;
}

/** Transform Again (Shift+Ctrl+T): repeat the last committed transform on the current target, one history step. */
export function transformAgain(doc: ImageDocument, o: BeginOptions = {}): Step | null {
  if (!lastTransform.matrix && !lastTransform.warp) return null;
  const t = FreeTransform.begin(doc, o);
  if (!t) return null;
  if (lastTransform.matrix) t.matrix = lastTransform.matrix.slice();
  else if (lastTransform.warp) t.warp = { ...lastTransform.warp, rect: t.box };
  return t.commit("Transform Again");
}

/** Apply a matrix to the current target in one step (scripts, actions, numeric dialogs). */
export function transformBy(doc: ImageDocument, m: Mat3, o: BeginOptions = {}): Step | null {
  const t = FreeTransform.begin(doc, o);
  if (!t) return null;
  t.matrix = m.slice();
  return t.commit();
}
