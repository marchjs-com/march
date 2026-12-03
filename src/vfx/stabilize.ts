// Video stabilization (march/vfx/stabilize): the global motion between consecutive small luma frames (96 × 54 is
// plenty) is estimated by a coarse-to-fine block search (translation), refined on a grid of blocks and fitted to a
// similarity (shift, turn, zoom). The camera path is the sum of those motions; a one-euro filter smooths it, and the
// difference smooth − actual is the correction for the current frame, written into the `stabilize` filter's params:
//   const st = stabilizer();
//   onFrame(() => { const c = st.push(sampleLuma(video), 96, 54, video.currentTime); params.set({ dx: c.dx, dy: c.dy, rotate: c.angle, zoom: c.zoom }); });
// The estimate runs in a Worker made from a blob: URL when one can be created; under a strict CSP (Trusted Types,
// no worker-src blob:) it runs on the main thread with the same function (a few ms at 96 × 54).
// Sample the INPUT of the chain (sampleLuma on the video), not the stabilized output, or the correction feeds back.
import { clamp } from "../core/util.ts";

/** Motion of the picture from one frame to the next (px of the sampled frame, y down; angle radians clockwise). @tr Bir kareden sonrakine görüntünün hareketi. */
export interface Motion { dx: number; dy: number; angle: number; scale: number; error: number }

/** Global motion between two luma frames (`cur` ≈ `prev` moved by the result). Pure and self-contained (it also runs in the Worker). @tr İki parlaklık karesi arasındaki genel hareket (saf). */
export function estimateMotion(prev: ArrayLike<number>, cur: ArrayLike<number>, w: number, h: number, range = 8): Motion {
  // mean |prev(x, y) − cur(x + sx, y + sy)| over the region
  const sad = (a: ArrayLike<number>, b: ArrayLike<number>, aw: number, x0: number, y0: number, x1: number, y1: number, sx: number, sy: number): number => {
    let s = 0;
    for (let y = y0; y < y1; y++) {
      const ra = y * aw, rb = (y + sy) * aw + sx;
      for (let x = x0; x < x1; x++) s += Math.abs(a[ra + x]! - b[rb + x]!);
    }
    return s / Math.max(1, (x1 - x0) * (y1 - y0));
  };
  // the best integer shift around (cx, cy) ± r, then a parabola through the neighbours for the fraction
  const search = (a: ArrayLike<number>, b: ArrayLike<number>, aw: number, x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, r: number): [number, number, number, boolean] => {
    let best = Infinity, bx = cx, by = cy, bd = Infinity;
    const n = 2 * r + 1, grid = new Float64Array(n * n);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const v = sad(a, b, aw, x0, y0, x1, y1, cx + dx, cy + dy);
      grid[(dy + r) * n + dx + r] = v;
      // ties (flat areas) go to the shift nearest the guess
      const d = dx * dx + dy * dy;
      if (v < best - 1e-9 || (v <= best + 1e-9 && d < bd)) { best = v; bx = cx + dx; by = cy + dy; bd = d; }
    }
    const ix = bx - cx + r, iy = by - cy + r;
    const edge = ix === 0 || iy === 0 || ix === n - 1 || iy === n - 1;
    const frac = (l: number, c: number, rr: number): number => { const d = l - 2 * c + rr; return d > 1e-9 ? Math.max(-0.5, Math.min(0.5, (l - rr) / (2 * d))) : 0; };
    const fx = ix > 0 && ix < n - 1 ? frac(grid[iy * n + ix - 1]!, best, grid[iy * n + ix + 1]!) : 0;
    const fy = iy > 0 && iy < n - 1 ? frac(grid[(iy - 1) * n + ix]!, best, grid[(iy + 1) * n + ix]!) : 0;
    return [bx + fx, by + fy, best, edge];
  };
  const none: Motion = { dx: 0, dy: 0, angle: 0, scale: 1, error: 0 };
  const m = Math.ceil(range) + 2;
  if (w < 2 * m + 8 || h < 2 * m + 8 || prev.length < w * h || cur.length < w * h) return none;
  // coarse: half size (2 × 2 averages), half the range
  const w2 = w >> 1, h2 = h >> 1;
  const half = (a: ArrayLike<number>): Float32Array => {
    const o = new Float32Array(w2 * h2);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
      const i = 2 * y * w + 2 * x;
      o[y * w2 + x] = (a[i]! + a[i + 1]! + a[i + w]! + a[i + w + 1]!) / 4;
    }
    return o;
  };
  const r2 = Math.ceil(range / 2), m2 = r2 + 1;
  const [cx, cy] = search(half(prev), half(cur), w2, m2, m2, w2 - m2, h2 - m2, 0, 0, r2);
  // fine: full size around twice the coarse shift
  const gx = Math.max(-range, Math.min(range, Math.round(cx * 2))), gy = Math.max(-range, Math.min(range, Math.round(cy * 2)));
  const [tx0, ty0, err] = search(prev, cur, w, m, m, w - m, h - m, gx, gy, 1);
  // local shifts on a 4 × 3 grid of blocks (textured ones), fitted to shift + turn + zoom about the centre
  const cols = 4, rows = 3, bw = Math.floor((w - 2 * m) / cols), bh = Math.floor((h - 2 * m) / rows);
  const pts: number[] = [];
  const lx = Math.round(tx0), ly = Math.round(ty0);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = m + c * bw, y0 = m + r * bh, x1 = x0 + bw, y1 = y0 + bh;
    if (x0 + lx - 2 < 0 || y0 + ly - 2 < 0 || x1 + lx + 2 > w || y1 + ly + 2 > h) continue;
    let s = 0, s2 = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = prev[y * w + x]!; s += v; s2 += v * v; }
    const n = bw * bh, varc = s2 / n - (s / n) ** 2;
    if (varc < 9) continue;
    const [bx, by, , edge] = search(prev, cur, w, x0, y0, x1, y1, lx, ly, 2);
    if (edge) continue;
    pts.push((x0 + x1 - 1) / 2 - (w - 1) / 2, (y0 + y1 - 1) / 2 - (h - 1) / 2, bx, by);
  }
  let dx = tx0, dy = ty0, angle = 0, scale = 1;
  const k = pts.length / 4;
  if (k >= 3) {
    let mx = 0, my = 0, mu = 0, mv = 0;
    for (let i = 0; i < pts.length; i += 4) { mx += pts[i]!; my += pts[i + 1]!; mu += pts[i]! + pts[i + 2]!; mv += pts[i + 1]! + pts[i + 3]!; }
    mx /= k; my /= k; mu /= k; mv /= k;
    let sxx = 0, sa = 0, sb = 0;
    for (let i = 0; i < pts.length; i += 4) {
      const X = pts[i]! - mx, Y = pts[i + 1]! - my, U = pts[i]! + pts[i + 2]! - mu, V = pts[i + 1]! + pts[i + 3]! - mv;
      sxx += X * X + Y * Y; sa += X * U + Y * V; sb += X * V - Y * U;
    }
    if (sxx > 1e-6) {
      const a = sa / sxx, b = sb / sxx;
      const ang = Math.atan2(b, a), sc = Math.hypot(a, b);
      if (Math.abs(ang) < 0.15 && Math.abs(sc - 1) < 0.15) {
        angle = ang; scale = sc;
        // the shift of the frame centre (origin): u = a x − b y + tx
        dx = mu - (a * mx - b * my); dy = mv - (b * mx + a * my);
      }
    }
  }
  return { dx, dy, angle, scale, error: err };
}

/** Correction for the current frame: the `stabilize` filter's params (dx, dy: fraction of the frame, y down; angle: degrees clockwise; zoom ≥ 1). @tr Geçerli kare için düzeltme. */
export interface Correction { dx: number; dy: number; angle: number; zoom: number }

/** Options of stabilizer(). @tr stabilizer() seçenekleri. */
export interface StabilizerOptions {
  /** 0–1: how smooth the camera path becomes (default 0.85; 1 ≈ a locked tripod, lower follows the camera more). */
  smoothing?: number | undefined;
  /** Largest correction as a fraction of the frame (default 0.1). */
  maxShift?: number | undefined;
  /** Largest turn correction in degrees (default 4). */
  maxAngle?: number | undefined;
  /** Crop zoom to hide moving edges (default true), with this cap (default 1.25). */
  crop?: boolean | undefined;
  maxZoom?: number | undefined;
  /** Search range in sample px per frame (default 8). */
  range?: number | undefined;
  /** Estimate in a Worker when possible (default true; then push() returns the latest finished correction). */
  worker?: boolean | undefined;
  /** A new correction is ready (also from the Worker). */
  onCorrection?: ((c: Correction) => void) | undefined;
}

/** What stabilizer() returns. @tr stabilizer()'ın döndürdüğü. */
export interface Stabilizer {
  /** Feed the next frame (luma w × h, or RGBA w × h × 4) at `time` seconds; returns the current correction. */
  push(luma: ArrayLike<number>, w: number, h: number, time: number): Correction;
  /** Forget the path (after a cut or a seek). */
  reset(): void;
  dispose(): void;
  /** The latest correction. */
  readonly correction: Correction;
  /** Is the estimate running in a Worker? */
  readonly threaded: boolean;
}

/** RGBA (or already luma) bytes → luma 0–255. @tr RGBA baytları → parlaklık. */
export function toLuma(bytes: ArrayLike<number>, w: number, h: number): Float32Array {
  const n = w * h, out = new Float32Array(n);
  if (bytes.length >= n * 4) for (let i = 0; i < n; i++) out[i] = 0.2126 * bytes[i * 4]! + 0.7152 * bytes[i * 4 + 1]! + 0.0722 * bytes[i * 4 + 2]!;
  else for (let i = 0; i < n && i < bytes.length; i++) out[i] = bytes[i]!;
  return out;
}

let lumaCanvas: { c: OffscreenCanvas | HTMLCanvasElement; g: CanvasRenderingContext2D } | null = null;
/** A small RGBA sample of a picture (a video, a canvas) through a 2D canvas: the stabilizer's input. @tr Bir görüntünün küçük RGBA örneği (2D tuval). */
export function sampleLuma(source: CanvasImageSource, w = 96, h = 54): Uint8ClampedArray | null {
  try {
    if (!lumaCanvas) {
      const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : document.createElement("canvas");
      // both canvases share this call; typed once as the DOM one
      const g = (c as HTMLCanvasElement).getContext("2d", { willReadFrequently: true });
      if (!g) return null;
      lumaCanvas = { c, g };
    }
    const { c, g } = lumaCanvas;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.drawImage(source, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  } catch { return null; }
}

/** One-euro low-pass: smooth when still, quick when the camera really moves. Starts at 0 (the path's start). */
interface Euro { x: number; d: number }
const alpha = (cutoff: number, dt: number): number => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
const euro = (s: Euro, v: number, dt: number, minCut: number, beta: number): number => {
  s.d += alpha(1, dt) * ((v - s.x) / dt - s.d);
  s.x += alpha(minCut + beta * Math.abs(s.d), dt) * (v - s.x);
  return s.x;
};

const workerSource = (): string =>
  `const estimateMotion = (${String(estimateMotion)});\nonmessage = (e) => { const d = e.data; postMessage({ id: d.id, m: estimateMotion(d.prev, d.cur, d.w, d.h, d.range) }); };`;

/** A camera-shake stabilizer: feed it small frames, apply its corrections with the `stabilize` filter. @tr Kamera sarsıntısı sabitleyici. */
export function stabilizer(o: StabilizerOptions = {}): Stabilizer {
  const smoothing = clamp(o.smoothing ?? 0.85, 0, 1);
  const minCut = 0.03 + (1 - smoothing) * 2, beta = 0.004 + (1 - smoothing) * 0.05;
  const maxShift = o.maxShift ?? 0.1, maxAngle = ((o.maxAngle ?? 4) * Math.PI) / 180, maxZoom = o.maxZoom ?? 1.25, range = o.range ?? 8;
  const path = { x: 0, y: 0, a: 0, s: 0 };
  const sm: Record<"x" | "y" | "a" | "s", Euro> = { x: { x: 0, d: 0 }, y: { x: 0, d: 0 }, a: { x: 0, d: 0 }, s: { x: 0, d: 0 } };
  let prev: Float32Array | null = null, pw = 0, ph = 0, lastTime = Number.NaN, zoomNow = 1, busy = false, seq = 0, disposed = false;
  let correction: Correction = { dx: 0, dy: 0, angle: 0, zoom: 1 };

  const integrate = (mo: Motion, time: number, w: number, h: number): void => {
    const dt = Number.isFinite(lastTime) && time > lastTime && time - lastTime < 1 ? time - lastTime : 1 / 30;
    lastTime = time;
    path.x += mo.dx; path.y += mo.dy; path.a += mo.angle; path.s += Math.log(mo.scale > 0 ? mo.scale : 1);
    // correction = smooth − actual, capped; a capped channel drags the smooth path along
    const chan = (k: "x" | "y" | "a" | "s", cap: number): number => {
      const v = euro(sm[k], path[k], dt, minCut, k === "x" || k === "y" ? beta : beta * 40);
      let c = v - path[k];
      if (Math.abs(c) > cap) { c = Math.sign(c) * cap; sm[k].x = path[k] + c; }
      return c;
    };
    const cx = chan("x", maxShift * w), cy = chan("y", maxShift * h), ca = chan("a", maxAngle), cs = chan("s", 0.1);
    const dx = cx / w, dy = cy / h;
    let zoom = Math.exp(cs);
    if (o.crop !== false) {
      const r = Math.max(w / h, h / w);
      const need = Math.min(maxZoom, Math.max(1, zoom) * (1 + 2 * Math.max(Math.abs(dx), Math.abs(dy))) * (Math.cos(ca) + Math.sin(Math.abs(ca)) * r));
      // grows at once, eases back slowly (no breathing)
      zoomNow = need >= zoomNow ? need : zoomNow + (need - zoomNow) * 0.03;
      zoom = zoomNow;
    }
    correction = { dx, dy, angle: (ca * 180) / Math.PI, zoom };
    o.onCorrection?.(correction);
  };

  // the Worker, when allowed (CSP / Trusted Types may refuse a blob: script: then the main thread)
  let worker: Worker | null = null, url = "";
  const pending = new Map<number, { time: number; w: number; h: number }>();
  if (o.worker !== false) {
    try {
      if (typeof Worker !== "undefined" && typeof Blob !== "undefined" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
        url = URL.createObjectURL(new Blob([workerSource()], { type: "text/javascript" }));
        worker = new Worker(url);
        worker.onmessage = (e: MessageEvent<{ id: number; m: Motion }>) => {
          busy = false;
          const job = pending.get(e.data.id);
          pending.delete(e.data.id);
          if (job && !disposed) integrate(e.data.m, job.time, job.w, job.h);
        };
        worker.onerror = () => { worker?.terminate(); worker = null; busy = false; pending.clear(); };
      }
    } catch { worker = null; }
  }

  const reset = (): void => {
    prev = null; lastTime = Number.NaN; zoomNow = 1; busy = false; pending.clear();
    path.x = path.y = path.a = path.s = 0;
    for (const s of Object.values(sm)) { s.x = 0; s.d = 0; }
    correction = { dx: 0, dy: 0, angle: 0, zoom: 1 };
  };

  return {
    get correction() { return correction; },
    get threaded() { return !!worker; },
    push(bytes, w, h, time) {
      if (disposed) return correction;
      if (w !== pw || h !== ph) { reset(); pw = w; ph = h; }
      const cur = toLuma(bytes, w, h);
      if (!prev) { prev = cur; lastTime = time; return correction; }
      if (worker) {
        // one frame in flight; a frame arriving meanwhile is skipped (the next one is compared with the last sent)
        if (busy) return correction;
        busy = true;
        const id = ++seq;
        pending.set(id, { time, w, h });
        worker.postMessage({ id, prev, cur, w, h, range }, [prev.buffer as ArrayBuffer]);
        prev = cur;
        return correction;
      }
      const mo = estimateMotion(prev, cur, w, h, range);
      prev = cur;
      integrate(mo, time, w, h);
      return correction;
    },
    reset,
    dispose() {
      disposed = true;
      worker?.terminate(); worker = null;
      if (url) URL.revokeObjectURL(url);
      prev = null; pending.clear();
    },
  };
}
