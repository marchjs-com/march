// march/media-tools/flash: photosensitivity checks after WCAG 2.3.1 (three flashes or below threshold) and 2.3.2
// (three flashes).
//   const m = flashMeter({ width, height }); m.push(imageData, timeMs) → { flashes, redFlashes, perSecond, risky, level }
//   await analyzeFlashes(videoOrBlobOrFrames, { fps, size }) → { safe, maxPerSecond, segments: [{ start, end, kind, peak }] }
//   safeAlternative(report) → hints, a slower playback rate and a calmer CSS filter
//
// How a flash is found (per frame, on a small copy of the picture):
// - general flash: a pixel's relative luminance (sRGB linearised, 0–1) changes by ≥ 0.10 against its last extreme, and
//   the darker of the two is < 0.80. Each pixel remembers its last extreme and direction, so a change spread over a
//   few frames still counts, and a slow drift (no new extreme within `settle` ms) does not.
// - red flash: a pixel is saturated red when R / (R + G + B) ≥ 0.8 (linear); its red value (R − G − B) × 320 changes
//   by more than 20 against its last extreme.
// - area: the changed pixels are counted per block of a 12 × 12 grid; a 10° field of view is a third of the frame
//   across and down (341 × 256 px of 1024 × 768), and a frame has a transition when, in some field, more than
//   `areaThreshold` (25 %) of the pixels changed the same way. A flash is a pair of opposing transitions.
// - level: "danger" when any 1-second window holds more than 3 general or red flashes (fails 2.3.1); "caution" when
//   it holds more than 2, when small flashes (any area ≥ `minArea` of a field) exceed 3 per second (fails 2.3.2), or
//   when a high-contrast regular pattern (≥ 5 light / dark stripe pairs of even width) fills part of the frame.
// A tool, not a certificate: it reads a scaled copy of the frames it is given.
import { t, messages } from "../core/i18n.ts";
import { openVideo, seekTo, grab, readCanvas, fitSize, checkAbort, breathe, type VideoSource, type Pixels } from "./frame-grab.ts";

export type { Pixels, VideoSource } from "./frame-grab.ts";

messages("tr", {
  "Slow the flashing down to at most 3 per second (now {0} per second).": "Yanıp sönmeyi saniyede en çok 3'e indirin (şimdi saniyede {0}).",
  "Lower the contrast between the light and dark phases.": "Açık ve koyu evreler arasındaki karşıtlığı azaltın.",
  "Avoid flashes of saturated red.": "Doygun kırmızı yanıp sönmelerden kaçının.",
  "Keep the flashing area below a quarter of the centre of the screen.": "Yanıp sönen alanı ekranın ortasının dörtte birinden küçük tutun.",
  "Break up the striped pattern or make it smaller.": "Çizgili deseni bölün ya da küçültün.",
});

export type FlashLevel = "safe" | "caution" | "danger";

export interface FlashState {
  /** General flashes counted so far (pairs of opposing transitions over a large enough area). */
  flashes: number;
  /** Red flashes counted so far. */
  redFlashes: number;
  /** General flashes in the last second. */
  perSecond: number;
  /** Red flashes in the last second. */
  redPerSecond: number;
  /** Flashes of any size (≥ minArea) in the last second (WCAG 2.3.2). */
  smallPerSecond: number;
  /** More than 3 general or red flashes in the last second (fails WCAG 2.3.1). */
  risky: boolean;
  level: FlashLevel;
  /** A high-contrast regular pattern is in this frame. */
  pattern: boolean;
  /** Largest share (0–1) of a 10° field that changed in this frame. */
  area: number;
  /** Time of the frame, ms. */
  time: number;
}

export interface FlashMeterOptions {
  /** Size of the frames pushed (ImageData must have it; other sources are drawn at it). */
  width: number;
  height: number;
  /** Share of a 10° field that must change for a transition (default 0.25, WCAG 2.3.1). */
  areaThreshold?: number | undefined;
  /** Share of a field that counts for the small-flash (2.3.2) check (default 0.02). */
  minArea?: number | undefined;
  /** A pixel's last extreme is forgotten after this many ms without a transition (default 500), so slow fades never count. */
  settle?: number | undefined;
}

export interface FlashMeter {
  /** Measure the next frame (ImageData of the meter's size, or anything drawable) at `timeMs`. */
  push(frame: ImageData | Pixels | CanvasImageSource, timeMs: number): FlashState;
  /** Forget everything (a new clip, a seek). */
  reset(): void;
  /** The last state. */
  readonly state: FlashState;
}

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

/** Relative luminance (0–1) of an sRGB colour, WCAG's formula. */
export const relativeLuminance = (r: number, g: number, b: number): number => 0.2126 * LIN[r & 255]! + 0.7152 * LIN[g & 255]! + 0.0722 * LIN[b & 255]!;

const GRID = 12, FIELD = 4;
const EMPTY = (): FlashState => ({ flashes: 0, redFlashes: 0, perSecond: 0, redPerSecond: 0, smallPerSecond: 0, risky: false, level: "safe", pattern: false, area: 0, time: 0 });

/** Times of transitions within the last second, and the total count. */
class Transitions {
  times: number[] = [];
  total = 0;
  last = 0;
  add(dir: number, time: number): void {
    if (dir === this.last) return;
    this.last = dir;
    this.total++;
    this.times.push(time);
  }
  perSecond(time: number): number {
    const ts = this.times;
    let k = 0;
    while (k < ts.length && ts[k]! <= time - 1000) k++;
    if (k) ts.splice(0, k);
    return ts.length / 2;
  }
  reset(): void { this.times = []; this.total = 0; this.last = 0; }
}

// regular high-contrast stripes along one line: ≥ 10 alternations with even run lengths
function stripedLine(L: Float32Array, start: number, stride: number, count: number): boolean {
  let state = 0, runs = 0, from = -1, sum = 0, sum2 = 0;
  for (let i = 0, o = start; i < count; i++, o += stride) {
    const v = L[o]!;
    const s = v >= 0.4 ? 1 : v <= 0.1 ? -1 : state;
    if (s !== state && s !== 0) {
      if (state !== 0) {
        if (from >= 0) { const len = i - from; sum += len; sum2 += len * len; runs++; }
        from = i;
      }
      state = s;
    }
  }
  // full runs between the first and the last edge: 10 stripes (5 pairs) give 8
  if (runs < 8) return false;
  const mean = sum / runs, sd = Math.sqrt(Math.max(0, sum2 / runs - mean * mean));
  return mean >= 2 && sd / mean < 0.35;
}

/** A flash meter for a stream of frames of one size. */
export function flashMeter(opts: FlashMeterOptions): FlashMeter {
  const W = Math.max(1, Math.round(opts.width)), H = Math.max(1, Math.round(opts.height)), n = W * H;
  const areaT = opts.areaThreshold ?? 0.25, minA = opts.minArea ?? 0.02, settle = opts.settle ?? 500;
  const ext = new Float32Array(n), extT = new Float32Array(n), dir = new Int8Array(n);
  const rext = new Float32Array(n), rextT = new Float32Array(n), rdir = new Int8Array(n);
  const cur = new Float32Array(n);
  const gx = Math.min(GRID, W), gy = Math.min(GRID, H), fx = Math.max(1, Math.round(gx / 3)), fy = Math.max(1, Math.round(gy / 3));
  const colB = new Uint8Array(W), rowB = new Uint16Array(H);
  for (let x = 0; x < W; x++) colB[x] = Math.floor((x * gx) / W);
  for (let y = 0; y < H; y++) rowB[y] = Math.floor((y * gy) / H) * gx;
  const blockPx = new Int32Array(gx * gy);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) blockPx[rowB[y]! + colB[x]!]!++;
  const up = new Int32Array(gx * gy), down = new Int32Array(gx * gy), rup = new Int32Array(gx * gy), rdown = new Int32Array(gx * gy);
  // the pixels of each field window (fx × fy blocks)
  const fieldPx: number[] = [];
  for (let by = 0; by + fy <= gy; by++) for (let bx = 0; bx + fx <= gx; bx++) {
    let s = 0;
    for (let y = by; y < by + fy; y++) for (let x = bx; x < bx + fx; x++) s += blockPx[y * gx + x]!;
    fieldPx.push(s);
  }
  // largest share of a field among the counts
  const fieldMax = (c: Int32Array): number => {
    let best = 0, k = 0;
    for (let by = 0; by + fy <= gy; by++) for (let bx = 0; bx + fx <= gx; bx++, k++) {
      let s = 0;
      for (let y = by; y < by + fy; y++) for (let x = bx; x < bx + fx; x++) s += c[y * gx + x]!;
      const f = s / (fieldPx[k] || 1);
      if (f > best) best = f;
    }
    return best;
  };
  const general = new Transitions(), red = new Transitions(), small = new Transitions();
  let inited = false, state = EMPTY(), ctx: CanvasRenderingContext2D | null = null;
  let lastTime = -Infinity;

  const reset = (): void => { inited = false; general.reset(); red.reset(); small.reset(); state = EMPTY(); lastTime = -Infinity; };

  const pixelsOf = (frame: ImageData | Pixels | CanvasImageSource): Pixels => {
    if ((frame as Pixels).data && typeof (frame as Pixels).width === "number") {
      const p = frame as Pixels;
      if (p.width !== W || p.height !== H) throw new RangeError(`flashMeter: frame is ${p.width}×${p.height}, the meter ${W}×${H}`);
      return p;
    }
    ctx ??= readCanvas(W, H);
    return grab(ctx, frame as CanvasImageSource);
  };

  const push = (frame: ImageData | Pixels | CanvasImageSource, time: number): FlashState => {
    const d = pixelsOf(frame).data;
    if (time < lastTime) reset(); // a jump back (seek, loop): start again
    lastTime = time;
    up.fill(0); down.fill(0); rup.fill(0); rdown.fill(0);
    for (let y = 0, j = 0, i = 0; y < H; y++) {
      const rb = rowB[y]!;
      for (let x = 0; x < W; x++, j++, i += 4) {
        const r = LIN[d[i]!]!, g = LIN[d[i + 1]!]!, b = LIN[d[i + 2]!]!;
        const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const sum = r + g + b;
        const rv = sum > 0 && r / sum >= 0.8 ? Math.max(0, r - g - b) * 320 : 0;
        cur[j] = L;
        if (!inited) { ext[j] = L; extT[j] = time; dir[j] = 0; rext[j] = rv; rextT[j] = time; rdir[j] = 0; continue; }
        const blk = rb + colB[x]!;
        // general: a transition against the last extreme
        const e = ext[j]!, dd = dir[j]!;
        if (L - e >= 0.1 && (L < e ? L : e) < 0.8 && dd !== 1) { up[blk]!++; dir[j] = 1; ext[j] = L; extT[j] = time; }
        else if (e - L >= 0.1 && (L < e ? L : e) < 0.8 && dd !== -1) { down[blk]!++; dir[j] = -1; ext[j] = L; extT[j] = time; }
        else if ((dd === 1 && L > e) || (dd === -1 && L < e)) { ext[j] = L; extT[j] = time; }
        else if (time - extT[j]! > settle) { ext[j] = L; extT[j] = time; }
        // red
        const re = rext[j]!, rd = rdir[j]!;
        if (rv - re > 20 && rd !== 1) { rup[blk]!++; rdir[j] = 1; rext[j] = rv; rextT[j] = time; }
        else if (re - rv > 20 && rd !== -1) { rdown[blk]!++; rdir[j] = -1; rext[j] = rv; rextT[j] = time; }
        else if ((rd === 1 && rv > re) || (rd === -1 && rv < re)) { rext[j] = rv; rextT[j] = time; }
        else if (time - rextT[j]! > settle) { rext[j] = rv; rextT[j] = time; }
      }
    }
    let area = 0;
    if (inited) {
      const u = fieldMax(up), dn = fieldMax(down), ru = fieldMax(rup), rdn = fieldMax(rdown);
      area = Math.max(u, dn);
      const dirOf = (a: number, b: number, lim: number, last: number): number => (a > lim && b > lim ? (last === 1 ? -1 : 1) : a > lim ? 1 : b > lim ? -1 : 0);
      const g = dirOf(u, dn, areaT, general.last), r = dirOf(ru, rdn, areaT, red.last), s = dirOf(u, dn, minA, small.last);
      if (g) general.add(g, time);
      if (r) red.add(r, time);
      if (s) small.add(s, time);
    }
    inited = true;
    // patterns: every 2nd row and column
    let rows = 0, cols = 0, rowsN = 0, colsN = 0;
    if (W >= 20) for (let y = 0; y < H; y += 2, rowsN++) if (stripedLine(cur, y * W, 1, W)) rows++;
    if (H >= 20) for (let x = 0; x < W; x += 2, colsN++) if (stripedLine(cur, x, W, H)) cols++;
    const pattern = (rowsN > 0 && rows / rowsN >= areaT / 3) || (colsN > 0 && cols / colsN >= areaT / 3);
    const perSecond = general.perSecond(time), redPerSecond = red.perSecond(time), smallPerSecond = small.perSecond(time);
    const risky = perSecond > 3 || redPerSecond > 3;
    const level: FlashLevel = risky ? "danger" : perSecond > 2 || redPerSecond > 2 || smallPerSecond > 3 || pattern ? "caution" : "safe";
    state = { flashes: general.total >> 1, redFlashes: red.total >> 1, perSecond, redPerSecond, smallPerSecond, risky, level, pattern, area, time };
    return state;
  };
  return { push, reset, get state() { return state; } };
}

// ------------------------------------------------------------------ whole clips

export type FlashKind = "general" | "red" | "pattern";
export interface FlashSegment {
  /** Seconds. A flash segment covers the 1-second windows that held too many flashes. */
  start: number;
  end: number;
  kind: FlashKind;
  /** Highest flashes per second inside (patterns: the share of lines striped, 0–1). */
  peak: number;
  /** "danger" (fails 2.3.1) or "caution". */
  level: Exclude<FlashLevel, "safe">;
}
export interface FlashSample { time: number; perSecond: number; redPerSecond: number; level: FlashLevel; pattern: boolean }
export interface FlashReport {
  /** No danger segment: passes the general and red flash thresholds. */
  safe: boolean;
  /** Highest general flashes in any second; red alike. */
  maxPerSecond: number;
  maxRedPerSecond: number;
  /** Total flashes counted. */
  flashes: number;
  redFlashes: number;
  segments: FlashSegment[];
  /** Every analysed frame (seconds), for a timeline. */
  samples: FlashSample[];
  duration: number;
  fps: number;
}
export interface AnalyzeOptions {
  /** Frames per second read from a video, or the rate of an ImageData list (default 30). */
  fps?: number | undefined;
  /** Width frames are read at, px (default 160). */
  size?: number | undefined;
  areaThreshold?: number | undefined;
  /** Called while analysing: fraction 0–1 and the meter's state at that frame. */
  onProgress?: ((fraction: number, state: FlashState) => void) | undefined;
  signal?: AbortSignal | undefined;
}

/** Group the analysed frames into segments (merged when they touch). */
export function segmentsOf(samples: readonly FlashSample[], fps = 30): FlashSegment[] {
  const out: FlashSegment[] = [];
  const add = (kind: FlashKind, level: FlashSegment["level"], start: number, end: number, peak: number): void => {
    const prev = [...out].reverse().find((s) => s.kind === kind && s.level === level);
    if (prev && start <= prev.end + 1e-6) { prev.end = Math.max(prev.end, end); prev.peak = Math.max(prev.peak, peak); }
    else out.push({ start: Math.max(0, start), end, kind, peak, level });
  };
  const frame = 1 / (fps || 30);
  for (const s of samples) {
    if (s.perSecond > 3) add("general", "danger", s.time - 1, s.time + frame, s.perSecond);
    else if (s.perSecond > 2 || (s.level === "caution" && !s.pattern && s.redPerSecond <= 2)) add("general", "caution", s.time - 1, s.time + frame, s.perSecond);
    if (s.redPerSecond > 3) add("red", "danger", s.time - 1, s.time + frame, s.redPerSecond);
    else if (s.redPerSecond > 2) add("red", "caution", s.time - 1, s.time + frame, s.redPerSecond);
  }
  // patterns: runs of patterned frames lasting at least 0.3 s
  let from = -1;
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i];
    if (s?.pattern) { if (from < 0) from = i; continue; }
    if (from >= 0) {
      const a = samples[from]!.time, b = samples[i - 1]!.time + frame;
      if (b - a >= 0.3) add("pattern", "caution", a, b, 1);
      from = -1;
    }
  }
  return out.sort((x, y) => x.start - y.start);
}

/**
 * Analyse a whole clip: a video (element, Blob or URL: seeked frame by frame at `fps`) or a list of frames
 * (ImageData of one size, `fps` apart). Resolves with the report; `onProgress` sees each frame's state.
 */
export async function analyzeFlashes(source: VideoSource | readonly (ImageData | Pixels)[], opts: AnalyzeOptions = {}): Promise<FlashReport> {
  const fps = opts.fps ?? 30, signal = opts.signal, samples: FlashSample[] = [];
  const record = (st: FlashState): void => { samples.push({ time: st.time / 1000, perSecond: st.perSecond, redPerSecond: st.redPerSecond, level: st.level, pattern: st.pattern }); };
  let meter: FlashMeter, duration: number;
  if (Array.isArray(source)) {
    const frames = source as readonly Pixels[];
    const f0 = frames[0];
    duration = frames.length / fps;
    meter = flashMeter({ width: f0?.width ?? 1, height: f0?.height ?? 1, areaThreshold: opts.areaThreshold });
    for (let i = 0; i < frames.length; i++) {
      checkAbort(signal);
      const st = meter.push(frames[i]!, (i * 1000) / fps);
      record(st);
      opts.onProgress?.((i + 1) / frames.length, st);
      if (i % 30 === 29) await breathe();
    }
  } else {
    const v = await openVideo(source as VideoSource, signal);
    try {
      const [w, h] = fitSize(v.width, v.height, opts.size ?? 160);
      const ctx = readCanvas(w, h);
      meter = flashMeter({ width: w, height: h, areaThreshold: opts.areaThreshold });
      duration = v.duration;
      const count = Math.max(1, Math.floor(duration * fps));
      for (let i = 0; i < count; i++) {
        const time = i / fps;
        await seekTo(v.video, time, signal);
        const st = meter.push(grab(ctx, v.video), time * 1000);
        record(st);
        opts.onProgress?.((i + 1) / count, st);
      }
    } finally { v.close(); }
  }
  const segments = segmentsOf(samples, fps);
  let maxPerSecond = 0, maxRed = 0;
  for (const s of samples) { if (s.perSecond > maxPerSecond) maxPerSecond = s.perSecond; if (s.redPerSecond > maxRed) maxRed = s.redPerSecond; }
  return {
    safe: !segments.some((s) => s.level === "danger"), maxPerSecond, maxRedPerSecond: maxRed,
    flashes: meter.state.flashes, redFlashes: meter.state.redFlashes, segments, samples, duration, fps,
  };
}

export interface SafeHint { id: "slow-down" | "reduce-contrast" | "avoid-red" | "shrink-area" | "break-pattern"; text: string }
export interface SafeAlternative {
  /** What to change in the content, most useful first (empty when the report is safe). */
  hints: SafeHint[];
  /** A playback rate that keeps the flashes at or under 3 per second (1 when already so). */
  playbackRate: number;
  /** A CSS filter that calms the flashes (lower contrast, less saturated red); "none" when not needed. */
  filter: string;
}

/** Advice for a risky clip, and a calmer way to play it (slower, lower contrast). Lowers the risk; not a guarantee. */
export function safeAlternative(report: Pick<FlashReport, "safe" | "maxPerSecond" | "maxRedPerSecond" | "segments">): SafeAlternative {
  const peak = Math.max(report.maxPerSecond, report.maxRedPerSecond);
  const hints: SafeHint[] = [];
  const flashing = report.segments.some((s) => s.kind !== "pattern");
  if (peak > 3) hints.push({ id: "slow-down", text: t`Slow the flashing down to at most 3 per second (now ${Math.round(peak * 10) / 10} per second).` });
  if (flashing) hints.push({ id: "reduce-contrast", text: t`Lower the contrast between the light and dark phases.` });
  if (report.maxRedPerSecond > 2) hints.push({ id: "avoid-red", text: t`Avoid flashes of saturated red.` });
  if (flashing) hints.push({ id: "shrink-area", text: t`Keep the flashing area below a quarter of the centre of the screen.` });
  if (report.segments.some((s) => s.kind === "pattern")) hints.push({ id: "break-pattern", text: t`Break up the striped pattern or make it smaller.` });
  const playbackRate = peak > 3 ? Math.max(0.25, Math.floor((3 / peak) * 0.95 * 100) / 100) : 1;
  const filter = report.safe && !hints.length ? "none" : `contrast(0.45) brightness(0.9)${report.maxRedPerSecond > 2 ? " saturate(0.3)" : ""}`;
  return { hints, playbackRate, filter };
}
