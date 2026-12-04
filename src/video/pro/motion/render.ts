// Comp renderer (march/video/pro/motion/render): draws a comp at time t to any CanvasRenderingContext2D-like target.
// Layers outside in/out, matte sources and non-solo layers (when something is solo) are skipped; 3D layers are
// projected and depth sorted; blend modes map to globalCompositeOperation; track mattes and layer effects go through an
// offscreen canvas factory; adjustment layers hand the canvas to the effects hook (media-fx). Sources come from hooks.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop comp|t|assets|canvas|effects|measure
//   DERIVE render order (transform.renderOrder) and per-layer placement, opacity, blur, light
//   GUARD inactive | matte source | not solo
//   DERIVE content: solid rect | asset frame | glyphs | shape drawables (Path2D only when available)
//   EXTEND effects hook (adjustment layers, layer effects) · offscreen hook (track mattes alpha/luma)
import type { BlendMode, Color, Comp, EffectRef, Layer } from "./comp.ts";
import { isActive, layerById, layerTime } from "./comp.ts";
import { valueAt } from "./keys.ts";
import { type Cmd, type Drawable, evalShapes, pathFromData as pathFromMask } from "./shapes.ts";
import { type Measure, glyphStates } from "./text.ts";
import { type Mat2D, type View, cameraAt, lightingAt, mul2D, placeLayer, renderOrder } from "./transform.ts";

/** The part of CanvasRenderingContext2D the renderer uses. */
export interface Ctx2D {
  canvas?: unknown;
  globalAlpha: number;
  globalCompositeOperation: string;
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  miterLimit: number;
  font: string;
  filter?: string;
  lineDashOffset?: number;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  save(): void;
  restore(): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  drawImage(img: any, x: number, y: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(a: number, b: number, c: number, d: number, e: number, f: number): void;
  closePath(): void;
  fill(...a: any[]): void;
  stroke(...a: any[]): void;
  clip(...a: any[]): void;
  fillText(s: string, x: number, y: number): void;
  setLineDash?(d: number[]): void;
  createLinearGradient?(x0: number, y0: number, x1: number, y1: number): { addColorStop(o: number, c: string): void };
  createRadialGradient?(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): { addColorStop(o: number, c: string): void };
  getImageData?(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray };
  putImageData?(d: any, x: number, y: number): void;
}

export interface Offscreen { ctx: Ctx2D; canvas: unknown }
export interface RenderOpts {
  /** Image / video frame / precomp frame for a source at layer time `t`. */
  assets?: ((sourceId: string, t: number, layer: Layer) => unknown) | undefined;
  /** Offscreen canvas factory (track mattes, layer effects). Without it those draw unmatted / without effects. */
  canvas?: ((w: number, h: number) => Offscreen | undefined) | undefined;
  /** media-fx: applies effect refs to a canvas in place. */
  effects?: ((refs: EffectRef[], canvas: unknown, ctx: Ctx2D, t: number) => void) | undefined;
  measure?: Measure | undefined;
  /** Output pixels per comp pixel (default 1). */
  scale?: number | undefined;
}

const BLEND: Partial<Record<BlendMode, string>> = { normal: "source-over", add: "lighter" };
export const compositeOp = (b: BlendMode | undefined): string => (b ? BLEND[b] ?? b : "source-over");

const c255 = (x: number | undefined) => Math.round(Math.min(1, Math.max(0, x ?? 0)) * 255);
/** CSS color of an RGBA 0..1 tuple, optionally lit by an RGB multiplier. */
export const css = (c: Color, light?: readonly number[]): string =>
  `rgba(${c255((c[0] ?? 0) * (light?.[0] ?? 1))},${c255((c[1] ?? 0) * (light?.[1] ?? 1))},${c255((c[2] ?? 0) * (light?.[2] ?? 1))},${Math.min(1, Math.max(0, c[3] ?? 1))})`;

const setM = (ctx: Ctx2D, m: Mat2D) => ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);

/** Traces commands into a Path2D when the platform has one (returned), else into the context's current path. */
export const tracePath = (ctx: Ctx2D, cmds: readonly Cmd[]): unknown => {
  const P = (globalThis as unknown as { Path2D?: new () => Ctx2D }).Path2D;
  const target: Pick<Ctx2D, "moveTo" | "lineTo" | "bezierCurveTo" | "closePath"> = P ? new P() : ctx;
  if (!P) ctx.beginPath();
  for (const c of cmds) {
    if (c[0] === "M") target.moveTo(c[1], c[2]);
    else if (c[0] === "L") target.lineTo(c[1], c[2]);
    else if (c[0] === "C") target.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
    else target.closePath();
  }
  return P ? target : undefined;
};

const paintStyle = (ctx: Ctx2D, d: Drawable, light: readonly number[]): unknown => {
  const g = d.paint.gradient;
  if (g) {
    const [x0 = 0, y0 = 0] = g.start, [x1 = 0, y1 = 0] = g.end;
    const grad = g.type === "radial" ? ctx.createRadialGradient?.(x0, y0, 0, x0, y0, Math.hypot(x1 - x0, y1 - y0)) : ctx.createLinearGradient?.(x0, y0, x1, y1);
    if (grad) { for (const s of g.stops) grad.addColorStop(Math.min(1, Math.max(0, s.at)), css(s.color, light)); return grad; }
    return css(g.stops[0]?.color ?? [0, 0, 0, 1], light);
  }
  return css(d.paint.color ?? [0, 0, 0, 1], light);
};

const drawDrawable = (ctx: Ctx2D, d: Drawable, m: Mat2D, alpha: number, light: readonly number[]) => {
  setM(ctx, mul2D(m, d.m));
  ctx.globalAlpha = alpha * d.opacity;
  const p = d.paint, path = tracePath(ctx, d.path), style = paintStyle(ctx, d, light);
  if (p.kind === "fill") {
    ctx.fillStyle = style;
    if (path) ctx.fill(path, p.rule ?? "nonzero"); else ctx.fill(p.rule ?? "nonzero");
    return;
  }
  ctx.strokeStyle = style;
  ctx.lineWidth = p.width ?? 1;
  ctx.lineCap = p.cap ?? "butt";
  ctx.lineJoin = p.join ?? "miter";
  ctx.miterLimit = p.miter ?? 4;
  ctx.setLineDash?.(p.dash ?? []);
  if (p.dashOffset !== undefined) ctx.lineDashOffset = p.dashOffset;
  if (path) ctx.stroke(path); else ctx.stroke();
};

/** Draws one layer's content (no matte, no effects) at comp time `t`. */
export const drawLayer = (comp: Comp, l: Layer, t: number, ctx: Ctx2D, base: Mat2D, view: View, opts: RenderOpts, blend = true): void => {
  const pl = placeLayer(comp, l.id, t, view);
  if (!pl.visible) return;
  const lt = layerTime(l, t), m = mul2D(base, pl.m), alpha = Math.min(1, Math.max(0, valueAt(l.opacity, lt) / 100));
  if (alpha <= 0) return;
  const light = lightingAt(comp, l.id, t);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = blend ? compositeOp(l.blend) : "source-over";
  if (pl.blur > 0.01 && "filter" in ctx) ctx.filter = `blur(${pl.blur.toFixed(2)}px)`;
  const adds = (l.masks ?? []).filter((k) => (k.mode ?? "add") === "add" && !k.inverted);
  if (adds.length) {
    setM(ctx, m);
    const cmds = adds.flatMap((k) => pathFromMask(k.path));
    const path = tracePath(ctx, cmds);
    if (path) ctx.clip(path); else ctx.clip();
  }
  setM(ctx, m);
  if (l.kind === "solid" && l.solid) {
    ctx.fillStyle = css(valueAt(l.solid.color, lt), light);
    ctx.fillRect(0, 0, l.solid.width ?? comp.width, l.solid.height ?? comp.height);
  } else if ((l.kind === "image" || l.kind === "video" || l.kind === "comp") && l.source) {
    const img = opts.assets?.(l.source, lt, l);
    if (img) ctx.drawImage(img, 0, 0);
  } else if (l.kind === "text" && l.text) {
    const size = l.text.size ?? 48;
    ctx.font = `${size}px ${l.text.font ?? "sans-serif"}`;
    for (const g of glyphStates(l, t, opts.measure)) {
      if (g.opacity <= 0) continue;
      const r = (g.rotation * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
      setM(ctx, mul2D(m, [c * g.scale[0], s * g.scale[0], -s * g.scale[1], c * g.scale[1], g.x, g.y]));
      ctx.globalAlpha = alpha * g.opacity;
      ctx.fillStyle = css(g.color, light);
      ctx.fillText(g.char, 0, 0);
    }
  } else if (l.kind === "shape" && l.shapes) {
    for (const d of evalShapes(l.shapes, lt)) drawDrawable(ctx, d, m, alpha, light);
  }
  ctx.restore();
};

const applyMatte = (dst: Offscreen, matte: Offscreen, mode: NonNullable<Layer["trackMatte"]>["mode"], w: number, h: number) => {
  if (mode.startsWith("luma") && matte.ctx.getImageData && matte.ctx.putImageData) {
    const img = matte.ctx.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = ((0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) * d[i + 3]!) / 255;
    }
    matte.ctx.putImageData(img, 0, 0);
  }
  const c = dst.ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = mode.endsWith("inverted") ? "destination-out" : "destination-in";
  c.drawImage(matte.canvas, 0, 0);
  c.globalCompositeOperation = "source-over";
};

/** Renders the comp at comp time `t`. */
export const renderComp = (comp: Comp, t: number, ctx: Ctx2D, opts: RenderOpts = {}): void => {
  const k = opts.scale ?? 1, base: Mat2D = [k, 0, 0, k, 0, 0], W = Math.ceil(comp.width * k), H = Math.ceil(comp.height * k);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, W, H);
  if (comp.background) { ctx.fillStyle = css(comp.background); ctx.fillRect(0, 0, W, H); }
  const view = cameraAt(comp, t);
  const solo = comp.layers.some((l) => l.solo && isActive(l, t));
  const mattes = new Set(comp.layers.filter((l) => l.trackMatte && isActive(l, t)).map((l) => l.trackMatte!.layer));
  for (const id of renderOrder(comp, t, view)) {
    const l = layerById(comp, id)!;
    if (mattes.has(id) || (solo && !l.solo)) continue;
    if (l.kind === "adjustment") {
      if (l.effects?.length && opts.effects) { ctx.setTransform(1, 0, 0, 1, 0, 0); opts.effects(l.effects, ctx.canvas, ctx, t); }
      continue;
    }
    const matte = l.trackMatte ? layerById(comp, l.trackMatte.layer) : undefined;
    const fx = !!(l.effects?.length && opts.effects);
    const off = (matte || fx) && opts.canvas ? opts.canvas(W, H) : undefined;
    if (!off) { drawLayer(comp, l, t, ctx, base, view, opts); continue; }
    drawLayer(comp, l, t, off.ctx, base, view, opts, false);
    if (fx) opts.effects!(l.effects!, off.canvas, off.ctx, t);
    if (matte && l.trackMatte) {
      const mo = opts.canvas!(W, H);
      if (mo) { drawLayer(comp, matte, t, mo.ctx, base, view, opts, false); applyMatte(off, mo, l.trackMatte.mode, W, H); }
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = compositeOp(l.blend);
    ctx.drawImage(off.canvas, 0, 0);
    ctx.restore();
  }
};
