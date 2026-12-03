// Shared pieces of the overlay filters (text, captions, lower third, watermark, logo): a 2D canvas that is never put
// in the page (no DOM insertion, no font loading: the system font stack or a family the page already has), cached per
// drawn value, and the rectangle of the frame it covers, given to the shader as uniforms.
import type { FilterContext, TexSource } from "./filter.ts";
import { clamp } from "../core/util.ts";

export type Canvas2D = HTMLCanvasElement | OffscreenCanvas;
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** A drawn layer: its canvas and size in px (plus anything the shader needs about its layout). */
export interface Drawn { canvas: Canvas2D; w: number; h: number; split?: number }

export const SYSTEM_FONT = `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
export const fontOf = (weight: string | number, px: number, family?: string): string =>
  `${weight} ${Math.max(1, Math.round(px * 10) / 10)}px ${family && family.trim() ? family : SYSTEM_FONT}`;

const ctx2d = (c: Canvas2D): Ctx2D | null => {
  const get = (c as { getContext?: unknown }).getContext;
  return typeof get === "function" ? ((c as HTMLCanvasElement).getContext("2d") as Ctx2D | null) : null;
};
/** A detached canvas (null without one: node, old workers). */
export function newCanvas(w: number, h: number): Canvas2D | null {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  const doc = (globalThis as { document?: { createElement?: (t: string) => unknown } }).document;
  try {
    const c = doc?.createElement ? (doc.createElement("canvas") as HTMLCanvasElement) : null;
    if (c && typeof c.getContext === "function") { c.width = w; c.height = h; return c; }
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  } catch { /* no canvas */ }
  return null;
}
/** Draw a w×h layer. @tr w×h bir katman çiz. */
export function paint(w: number, h: number, draw: (g: Ctx2D) => void, extra?: Partial<Drawn>): Drawn | null {
  const c = newCanvas(w, h), g = c && ctx2d(c);
  if (!c || !g) return null;
  draw(g);
  return { canvas: c, w: c.width, h: c.height, ...extra };
}
let mg: Ctx2D | null = null;
/** A shared context for measuring text before sizing a layer. */
export function measurer(): Ctx2D | null {
  if (!mg) { const c = newCanvas(1, 1); mg = c && ctx2d(c); }
  return mg;
}

/** A small least-recently-used cache of drawn layers, one per filter module (keys: the drawn values and frame size). */
export function layerCache(max = 8): (key: string, make: () => Drawn | null) => Drawn | null {
  const m = new Map<string, Drawn>();
  return (key, make) => {
    const hit = m.get(key);
    if (hit) { m.delete(key); m.set(key, hit); return hit; }
    const v = make();
    if (v) { m.set(key, v); if (m.size > max) m.delete(m.keys().next().value as string); }
    return v;
  };
}

/** Lines of text wrapped to maxW px (explicit line breaks kept). */
export function wrap(g: Ctx2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${word}` : word;
      if (line && g.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}
/** A rounded-rectangle path. */
export function roundRect(g: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  r = clamp(h / 2, 0, Math.min(r, w / 2));
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
  g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r);
  g.closePath();
}
/** "#rrggbb" + alpha → rgba(). */
export function rgba(hex: string, a: number): string {
  let s = String(hex).trim().replace(/^#/, "");
  if (s.length === 3) s = s.split("").map((x) => x + x).join("");
  const n = /^[0-9a-f]{6}$/i.test(s) ? parseInt(s, 16) : 0xffffff;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1)})`;
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, Number(x) || 0));
/**
 * Where a w×h px box sits in the frame: point [x, y] (0–1, y down) moves it across the space left inside a margin
 * (fraction of the height), so [0, 0] is the top-left corner, [1, 1] the bottom-right, [0.5, 0.5] the centre: it never
 * leaves the frame. Returned as GL uv [x0, y0, x1, y1] (y up).
 */
export function placeIn(W: number, H: number, w: number, h: number, pt: readonly number[] | undefined, margin: number): [number, number, number, number] {
  const m = Math.max(0, margin) * H, fx = W - w - 2 * m, fy = H - h - 2 * m;
  const px = fx >= 0 ? m + fx * clamp01(pt?.[0] ?? 0.5) : (W - w) / 2;
  const py = fy >= 0 ? m + fy * clamp01(pt?.[1] ?? 0.5) : (H - h) / 2;
  return [px / W, 1 - (py + h) / H, (px + w) / W, 1 - py / H];
}
/** Uniforms of a layer: x_rect (GL uv box) and x_on. */
export function layerUniforms(d: Drawn | null, rect: readonly number[]): Record<string, number | readonly number[]> {
  return { x_on: d ? 1 : 0, x_rect: d ? rect : [0, 0, 0, 0] };
}
export const LAYER_DECL = "uniform vec4 x_rect; uniform float x_on;";
/** GLSL: the layer's own uv at a frame uv, and whether it is inside. */
export const LAYER = `
vec2 layerUV(vec2 uv){ return (uv - x_rect.xy) / max(x_rect.zw - x_rect.xy, vec2(1e-6)); }
bool inLayer(vec2 q){ return x_on > 0.5 && q.x >= 0.0 && q.y >= 0.0 && q.x <= 1.0 && q.y <= 1.0; }`;

/** Pixel size of an image-like source. */
export function sourceSize(s: unknown): [number, number] {
  const x = (s ?? {}) as { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; displayWidth?: number; displayHeight?: number; width?: number; height?: number };
  return [x.videoWidth || x.naturalWidth || x.displayWidth || x.width || 0, x.videoHeight || x.naturalHeight || x.displayHeight || x.height || 0];
}
/** An image from a named renderer input, else a given bitmap / image element (data param). */
export function imageFrom(name: string, bitmap: unknown, ctx: FilterContext): TexSource {
  const s = name ? ctx.input(name) : null;
  if (s) return s;
  const [w, h] = sourceSize(bitmap);
  return w > 0 && h > 0 ? (bitmap as TexSource) : null;
}
