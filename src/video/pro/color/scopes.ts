// Video scopes (march/video/pro/color/scopes): luma waveform, RGB parade, vectorscope (with the skin-tone line and
// 75% / 100% color targets) and histogram as Uint32Array density grids, plus min/max/clipping stats. Input is
// encoded RGBA bytes (ImageData or a Uint8ClampedArray + width/height), read every `step` pixels. Pure, allocation
// per call only: made to run in a worker and post the grids back (transferable buffers).
//
// Pseudocode:
//   READ prop pixels (RGBA, width, height, step)
//   DERIVE luma Y' = Rec.709 weights on encoded values
//   DERIVE density grids (waveform columns × 256, parade 3×, vectorscope 256 × 256 Cb/Cr, histogram 4 × 256)
//   DERIVE stats (min, max, clipped %)
//   DERIVE display intensities (log scale to 0..255)

export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }
export interface Grid { data: Uint32Array; width: number; height: number; samples: number }

const Y = (r: number, g: number, b: number) => (54 * r + 183 * g + 19 * b + 128) >> 8; // 0.2126, 0.7152, 0.0722 in /256
const stepOf = (s: number | undefined) => Math.max(1, Math.floor(s ?? 1) || 1);

function each(p: Pixels, step: number | undefined, fn: (r: number, g: number, b: number, x: number) => void): number {
  const { data, width: w, height: h } = p, st = stepOf(step);
  let n = 0;
  for (let y = 0; y < h; y += st)
    for (let x = 0, i = y * w * 4; x < w; x += st, i += st * 4) { fn(data[i]!, data[i + 1]!, data[i + 2]!, x); n++; }
  return n;
}

/** Luma waveform: `columns` × 256 grid; row 0 = black, row 255 = white; column = x position. */
export function waveform(p: Pixels, o: { columns?: number | undefined; step?: number | undefined } = {}): Grid {
  const cols = Math.max(1, Math.min(4096, Math.floor(o.columns ?? 256))), g = new Uint32Array(cols * 256), k = cols / p.width;
  const samples = each(p, o.step, (r, gg, b, x) => { g[Y(r, gg, b) * cols + Math.min(cols - 1, Math.floor(x * k))]!++; });
  return { data: g, width: cols, height: 256, samples };
}

/** RGB parade: three waveforms (R, G, B), each `columns` × 256. */
export function parade(p: Pixels, o: { columns?: number | undefined; step?: number | undefined } = {}): [Grid, Grid, Grid] {
  const cols = Math.max(1, Math.min(4096, Math.floor(o.columns ?? 256))), k = cols / p.width;
  const R = new Uint32Array(cols * 256), G = new Uint32Array(cols * 256), B = new Uint32Array(cols * 256);
  const samples = each(p, o.step, (r, g, b, x) => {
    const c = Math.min(cols - 1, Math.floor(x * k));
    R[r * cols + c]!++; G[g * cols + c]!++; B[b * cols + c]!++;
  });
  return [R, G, B].map((data) => ({ data, width: cols, height: 256, samples })) as [Grid, Grid, Grid];
}

/** Grid position (x, y in 0..255) of a Cb/Cr pair (each −0.5..0.5); +Cr is up, as on a hardware scope. */
export const cbcrToGrid = (cb: number, cr: number): [number, number] => [
  Math.min(255, Math.max(0, Math.round(127.5 + cb * 255))),
  Math.min(255, Math.max(0, Math.round(127.5 - cr * 255))),
];
const cbcr = (r: number, g: number, b: number): [number, number] => {
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [(b - y) / 1.8556, (r - y) / 1.5748];
};

/** Vectorscope: 256 × 256 Cb/Cr density grid (Rec.709 color difference on encoded values). */
export function vectorscope(p: Pixels, o: { step?: number | undefined } = {}): Grid {
  const g = new Uint32Array(256 * 256);
  const samples = each(p, o.step, (r, gg, b) => {
    const y = (54 * r + 183 * gg + 19 * b) / 256;
    const x = Math.min(255, Math.max(0, Math.round(127.5 + (b - y) / 1.8556)));
    const v = Math.min(255, Math.max(0, Math.round(127.5 - (r - y) / 1.5748)));
    g[v * 256 + x]!++;
  });
  return { data: g, width: 256, height: 256, samples };
}

/** Vectorscope overlay: skin-tone line (angle in degrees from +Cb, counter-clockwise) and 75% / 100% targets. */
export function vectorscopeTargets(): { skinAngle: number; skinLine: [[number, number], [number, number]]; targets75: Record<string, [number, number]>; targets100: Record<string, [number, number]> } {
  const bars: Record<string, [number, number, number]> = { R: [1, 0, 0], Yl: [1, 1, 0], G: [0, 1, 0], Cy: [0, 1, 1], B: [0, 0, 1], Mg: [1, 0, 1] };
  const t = (k: number) => Object.fromEntries(Object.entries(bars).map(([n, c]) => [n, cbcrToGrid(...cbcr(c[0] * k, c[1] * k, c[2] * k))])) as Record<string, [number, number]>;
  const skinAngle = 123, th = (skinAngle * Math.PI) / 180;
  return { skinAngle, skinLine: [[127.5, 127.5], cbcrToGrid(0.5 * Math.cos(th), 0.5 * Math.sin(th))], targets75: t(0.75), targets100: t(1) };
}

/** Histogram: 4 × 256 bins (rows R, G, B, Luma). */
export function histogram(p: Pixels, o: { step?: number | undefined } = {}): Grid {
  const g = new Uint32Array(4 * 256);
  const samples = each(p, o.step, (r, gg, b) => { g[r]!++; g[256 + gg]!++; g[512 + b]!++; g[768 + Y(r, gg, b)]!++; });
  return { data: g, width: 256, height: 4, samples };
}

export interface ScopeStats {
  min: [number, number, number, number];
  max: [number, number, number, number];
  /** Percent of sampled pixels at 0 / 255 in any channel. */
  clipLow: number;
  clipHigh: number;
  samples: number;
}

/** Min / max of R, G, B, Luma (0..255) and clipping percentages. */
export function scopeStats(p: Pixels, o: { step?: number | undefined } = {}): ScopeStats {
  const mn: [number, number, number, number] = [255, 255, 255, 255], mx: [number, number, number, number] = [0, 0, 0, 0];
  let lo = 0, hi = 0;
  const samples = each(p, o.step, (r, g, b) => {
    const v = [r, g, b, Y(r, g, b)];
    for (let c = 0; c < 4; c++) { if (v[c]! < mn[c]!) mn[c] = v[c]!; if (v[c]! > mx[c]!) mx[c] = v[c]!; }
    if (r === 0 || g === 0 || b === 0) lo++;
    if (r === 255 || g === 255 || b === 255) hi++;
  });
  return samples
    ? { min: mn, max: mx, clipLow: (100 * lo) / samples, clipHigh: (100 * hi) / samples, samples }
    : { min: [0, 0, 0, 0], max: [0, 0, 0, 0], clipLow: 0, clipHigh: 0, samples: 0 };
}

/** Grid counts → 0..255 intensities (log scale by default) for drawing. */
export function normalize(grid: Uint32Array, o: { log?: boolean | undefined; max?: number | undefined; out?: Uint8ClampedArray | undefined } = {}): Uint8ClampedArray {
  const out = o.out ?? new Uint8ClampedArray(grid.length);
  let m = o.max ?? 0;
  if (!m) for (let i = 0; i < grid.length; i++) if (grid[i]! > m) m = grid[i]!;
  if (!m) { out.fill(0); return out; }
  if (o.log === false) for (let i = 0; i < grid.length; i++) out[i] = (grid[i]! * 255) / m;
  else { const k = 255 / Math.log1p(m); for (let i = 0; i < grid.length; i++) out[i] = Math.log1p(grid[i]!) * k; }
  return out;
}
