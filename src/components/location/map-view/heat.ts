// Heat layer of MapView: a density picture of weighted points on a canvas. Each point stamps a soft alpha disc; the
// summed alpha is then coloured through a 256-step ramp made from theme colours (heatRamp). Canvas only, no DOM per point.

/** A colour as [r, g, b] (0–255). */
export type Rgb = [number, number, number];

/** Parse "rgb(r, g, b)" / "rgba(…)" / "#rrggbb" (what getComputedStyle gives) into [r, g, b]; null when unreadable. */
export function parseRgb(css: string): Rgb | null {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(css);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const x = /^#([0-9a-f]{6})$/i.exec(css.trim());
  if (x) { const n = parseInt(x[1]!, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  return null;
}

/** A 256-step colour ramp (RGBA bytes) through the given colours, evenly spaced; the low end fades in. */
export function heatRamp(colors: readonly Rgb[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(256 * 4);
  const list = colors.length ? colors : [[0, 0, 255], [255, 0, 0]] as Rgb[];
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (list.length - 1), k = Math.min(list.length - 2, Math.floor(t)), f = list.length > 1 ? t - k : 0;
    const a = list[Math.max(0, k)]!, b = list[Math.min(list.length - 1, k + 1)]!;
    out[i * 4] = a[0] + (b[0] - a[0]) * f;
    out[i * 4 + 1] = a[1] + (b[1] - a[1]) * f;
    out[i * 4 + 2] = a[2] + (b[2] - a[2]) * f;
    out[i * 4 + 3] = Math.min(255, i * 2.2);
  }
  return out;
}

/** A heat point on screen: px position and a weight. */
export interface HeatPx { x: number; y: number; w: number }

let stamp: { r: number; c: HTMLCanvasElement } | null = null;
// the soft disc every point stamps (one canvas, made again only when the radius changes)
function disc(doc: Document, r: number): HTMLCanvasElement | null {
  if (stamp?.r === r) return stamp.c;
  const c = doc.createElement("canvas");
  c.width = c.height = r * 2;
  const g = c.getContext("2d");
  if (!g) return null;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, r * 2, r * 2);
  stamp = { r, c };
  return c;
}

/** Draw the heat of `points` on `ctx` (already sized; the canvas is cleared). `max`: the weight that is full heat. */
export function drawHeat(ctx: CanvasRenderingContext2D, points: readonly HeatPx[], o: { radius: number; max: number; ramp: Uint8ClampedArray; opacity?: number }): void {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  if (!width || !height || !points.length) return;
  const r = Math.max(2, Math.round(o.radius)), d = disc(ctx.canvas.ownerDocument, r);
  if (!d) return;
  for (const p of points) {
    if (p.x < -r || p.y < -r || p.x > width + r || p.y > height + r) continue;
    ctx.globalAlpha = Math.min(1, Math.max(0.02, p.w / o.max));
    ctx.drawImage(d, p.x - r, p.y - r);
  }
  ctx.globalAlpha = 1;
  const img = ctx.getImageData(0, 0, width, height), px = img.data, ramp = o.ramp, op = o.opacity ?? 0.85;
  for (let i = 3; i < px.length; i += 4) {
    const a = px[i]!;
    if (!a) continue;
    const j = a * 4;
    px[i - 3] = ramp[j]!; px[i - 2] = ramp[j + 1]!; px[i - 1] = ramp[j + 2]!; px[i] = ramp[j + 3]! * op;
  }
  ctx.putImageData(img, 0, 0);
}
