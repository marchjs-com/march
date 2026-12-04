// march/media-tools/quality: how close a copy is to its original.
//   psnr(a, b) · ssim(a, b) · ssimMap(a, b) · diffImage(a, b) on ImageData (pure, typed arrays, node-safe)
//   audioSnr(a, b) · spectralDistance(a, b) · alignLag(a, b) on Float32Array samples (pure)
//   compareVideos(a, b, { samples }) · compareAudio(a, b) in the browser (seek / decode both, then the pure functions)
//   verdict(score) · suggestion({ sizeA, sizeB, ssim }) for the words shown to people
// The pure functions allocate per call (one luma plane, one FFT buffer), never per pixel or sample.
import { t, messages } from "../core/i18n.ts";
import { openVideo, seekTo, grab, readCanvas, fitSize, checkAbort, makeImageData, breathe, type VideoSource, type Pixels } from "./frame-grab.ts";
import { clamp } from "../core/util.ts";

export type { Pixels, VideoSource } from "./frame-grab.ts";

messages("tr", {
  "Same quality, {0}% smaller": "Aynı kalite, %{0} daha küçük",
  "Nearly the same quality, {0}% smaller": "Neredeyse aynı kalite, %{0} daha küçük",
  "{0}% smaller, but the difference is visible": "%{0} daha küçük ama fark görülüyor",
  "{0}% smaller, with a clear loss of quality": "%{0} daha küçük ama kalite belirgin biçimde düşük",
  "{0}% larger without better quality": "%{0} daha büyük, kalite artmadan",
  "{0}% larger": "%{0} daha büyük",
  "Same size, same quality": "Aynı boyut, aynı kalite",
  "Same size, lower quality": "Aynı boyut, daha düşük kalite",
});

function same(a: Pixels, b: Pixels): void {
  if (a.width !== b.width || a.height !== b.height) throw new RangeError(`Sizes differ: ${a.width}×${a.height} and ${b.width}×${b.height}`);
}

// ------------------------------------------------------------------ images

/** Mean squared error over R, G and B (alpha is ignored). */
export function mse(a: Pixels, b: Pixels): number {
  same(a, b);
  const A = a.data, B = b.data, n = A.length;
  let s = 0;
  for (let i = 0; i < n; i += 4) {
    const r = A[i]! - B[i]!, g = A[i + 1]! - B[i + 1]!, c = A[i + 2]! - B[i + 2]!;
    s += r * r + g * g + c * c;
  }
  return n ? s / ((n / 4) * 3) : 0;
}

/** PSNR in dB of a mean squared error (8-bit peak); Infinity for 0. */
export const psnrOf = (meanSquared: number): number => (meanSquared <= 0 ? Infinity : 10 * Math.log10(65025 / meanSquared));

/** Peak signal-to-noise ratio in dB over R, G, B (Infinity when the images are equal). Above 40 dB is hard to see. */
export function psnr(a: Pixels, b: Pixels): number {
  return psnrOf(mse(a, b));
}

/** The luma plane (BT.601 weights, 0–255) of an image; pass `out` to reuse a buffer. */
export function luma(p: Pixels, out: Float32Array = new Float32Array(p.width * p.height)): Float32Array {
  const d = p.data, n = Math.min(out.length, p.width * p.height);
  for (let i = 0, j = 0; j < n; i += 4, j++) out[j] = 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
  return out;
}

export interface SsimOptions {
  /** Window side in px (default 8): plain 8×8 windows, no Gaussian weights. */
  window?: number | undefined;
  /** Distance between windows in px (ssim: half a window, ssimMap: a whole window, so the map tiles the image). */
  step?: number | undefined;
}

/** A per-window SSIM grid: `cols × rows` values row by row, 1 = identical; window and step in px. */
export type SsimMap = Float32Array & { cols: number; rows: number; window: number; step: number };

// window start positions along one side: every `step`, plus one flush with the end
function starts(len: number, win: number, step: number): number[] {
  const out: number[] = [];
  const last = len - win;
  for (let p = 0; p <= last; p += step) out.push(p);
  if (!out.length || out[out.length - 1]! < last) out.push(Math.max(0, last));
  return out;
}

const C1 = (0.01 * 255) ** 2, C2 = (0.03 * 255) ** 2;

/** SSIM over two luma planes of the same size; writes each window's value into `out` when given. */
export function ssimLuma(la: Float32Array, lb: Float32Array, width: number, height: number, win = 8, step = win, out?: Float32Array | null): number {
  const wx = Math.min(win, width), wy = Math.min(win, height);
  const xs = starts(width, wx, Math.max(1, step)), ys = starts(height, wy, Math.max(1, step));
  const n = wx * wy, k1 = n > 1 ? n / (n - 1) : 1;
  let sum = 0, k = 0;
  for (const y0 of ys) {
    for (const x0 of xs) {
      let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
      for (let y = y0; y < y0 + wy; y++) {
        let o = y * width + x0;
        const e = o + wx;
        for (; o < e; o++) {
          const p = la[o]!, q = lb[o]!;
          sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q;
        }
      }
      const ma = sa / n, mb = sb / n;
      // sample (n − 1) variances and covariance, as in the reference implementation
      const va = (saa / n - ma * ma) * k1, vb = (sbb / n - mb * mb) * k1, cov = (sab / n - ma * mb) * k1;
      const s = ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
      if (out) out[k] = s;
      sum += s;
      k++;
    }
  }
  return k ? sum / k : 1;
}

/** Structural similarity 0–1 on luma (1 = identical): 8×8 windows every 4 px, the standard C1 / C2 constants. */
export function ssim(a: Pixels, b: Pixels, opts: SsimOptions = {}): number {
  same(a, b);
  const win = opts.window ?? 8;
  return ssimLuma(luma(a), luma(b), a.width, a.height, win, opts.step ?? Math.max(1, win >> 1));
}

/** SSIM per window as a grid (`cols × rows`, tiles of `window` px by default) for a heat overlay. */
export function ssimMap(a: Pixels, b: Pixels, opts: SsimOptions = {}): SsimMap {
  same(a, b);
  const win = opts.window ?? 8, step = Math.max(1, opts.step ?? win);
  const cols = starts(a.width, Math.min(win, a.width), step).length, rows = starts(a.height, Math.min(win, a.height), step).length;
  const map = new Float32Array(cols * rows);
  ssimLuma(luma(a), luma(b), a.width, a.height, win, step, map);
  return Object.assign(map, { cols, rows, window: win, step });
}

export interface DiffOptions {
  /** Multiplies the differences so small ones show (default 4). @tr Küçük farklar görünsün diye farkları çarpar (varsayılan 4). */
  amplify?: number | undefined;
  /** A see-through heat layer (amber → red where pixels differ) instead of the raw difference. */
  heat?: boolean | undefined;
}

/** The difference of two images as an image: |a − b| × amplify per channel (black = equal), or a heat layer. */
export function diffImage(a: Pixels, b: Pixels, opts: DiffOptions = {}): ImageData {
  same(a, b);
  const A = a.data, B = b.data, n = A.length, k = opts.amplify ?? 4, out = new Uint8ClampedArray(n);
  if (opts.heat) {
    for (let i = 0; i < n; i += 4) {
      const m = Math.min(255, ((Math.abs(A[i]! - B[i]!) + Math.abs(A[i + 1]! - B[i + 1]!) + Math.abs(A[i + 2]! - B[i + 2]!)) / 3) * k);
      out[i] = 255; out[i + 1] = 200 - m * 0.7; out[i + 2] = 40; out[i + 3] = m;
    }
  } else {
    for (let i = 0; i < n; i += 4) {
      out[i] = Math.abs(A[i]! - B[i]!) * k; out[i + 1] = Math.abs(A[i + 1]! - B[i + 1]!) * k; out[i + 2] = Math.abs(A[i + 2]! - B[i + 2]!) * k; out[i + 3] = 255;
    }
  }
  return makeImageData(out, a.width, a.height);
}

/**
 * An SSIM grid as a small image (one pixel per window) to stretch over the picture: clear where SSIM is 1, amber then
 * red as it falls to `floor` (default 0.6) and below.
 */
export function ssimHeat(map: SsimMap, opts: { floor?: number } = {}): ImageData {
  const floor = opts.floor ?? 0.6, out = new Uint8ClampedArray(map.cols * map.rows * 4);
  for (let i = 0, o = 0; i < map.length; i++, o += 4) {
    const bad = Math.max(0, Math.min(1, (1 - map[i]!) / (1 - floor)));
    out[o] = 245; out[o + 1] = 190 - bad * 160; out[o + 2] = 40 + bad * 30; out[o + 3] = Math.pow(bad, 0.7) * 220;
  }
  return makeImageData(out, map.cols, map.rows);
}

// ------------------------------------------------------------------ audio

/** Root mean square of samples. */
export function rms(a: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * a[i]!;
  return a.length ? Math.sqrt(s / a.length) : 0;
}

export interface AlignOptions {
  /** Largest shift searched, in samples (default 4096: codec delays are a few thousand samples). */
  maxLag?: number | undefined;
  /** Work cap in multiply-adds (default 4e7): a centred block of samples is correlated, not the whole signal. */
  budget?: number | undefined;
}

/**
 * The shift that lines `b` up with `a` by cross-correlation: `b[i + lag]` matches `a[i]` (positive when b starts
 * later). Correlates a centred block of samples over every shift up to `maxLag`.
 */
export function alignLag(a: Float32Array, b: Float32Array, opts: AlignOptions = {}): number {
  const n = Math.min(a.length, b.length);
  const maxLag = clamp(opts.maxLag ?? 4096, 0, n >> 2);
  if (!maxLag) return 0;
  const P = Math.min(n - 2 * maxLag, Math.floor((opts.budget ?? 4e7) / (2 * maxLag + 1)));
  if (P <= 0) return 0;
  const s = (n - P) >> 1;
  let best = 0, bestC = -Infinity;
  for (let d = -maxLag; d <= maxLag; d++) {
    let c = 0;
    for (let i = s, j = s + d, e = s + P; i < e; i++, j++) c += a[i]! * b[j]!;
    if (c > bestC) { bestC = c; best = d; }
  }
  return best;
}

/** The overlap of a and b once b is shifted by `lag`: [first index in a, end index in a). */
const overlap = (a: Float32Array, b: Float32Array, lag: number): [number, number] => [Math.max(0, -lag), Math.min(a.length, b.length - lag)];

/**
 * Signal-to-noise ratio of a copy in dB: the energy of `a` over the energy of `a − b`, after lining `b` up with `a`
 * (cross-correlation; pass `lag` to skip the search). Infinity when they are equal.
 */
export function audioSnr(a: Float32Array, b: Float32Array, opts: AlignOptions & { lag?: number | undefined } = {}): number {
  const lag = opts.lag ?? alignLag(a, b, opts);
  const [s, e] = overlap(a, b, lag);
  let sig = 0, noise = 0;
  for (let i = s; i < e; i++) { const x = a[i]!, r = x - b[i + lag]!; sig += x * x; noise += r * r; }
  if (noise === 0) return Infinity;
  return sig === 0 ? -Infinity : 10 * Math.log10(sig / noise);
}

// radix-2 FFT, tables cached per size
const fftTables = new Map<number, { rev: Uint32Array; cos: Float64Array; sin: Float64Array; hann: Float64Array }>();
function tables(N: number): { rev: Uint32Array; cos: Float64Array; sin: Float64Array; hann: Float64Array } {
  let tb = fftTables.get(N);
  if (tb) return tb;
  const bits = Math.log2(N), rev = new Uint32Array(N), cos = new Float64Array(N >> 1), sin = new Float64Array(N >> 1), hann = new Float64Array(N);
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0, x = i; b < bits; b++, x >>= 1) r = (r << 1) | (x & 1); rev[i] = r; }
  for (let i = 0; i < N >> 1; i++) { cos[i] = Math.cos((2 * Math.PI * i) / N); sin[i] = -Math.sin((2 * Math.PI * i) / N); }
  for (let i = 0; i < N; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  tb = { rev, cos, sin, hann };
  fftTables.set(N, tb);
  return tb;
}
function fft(re: Float64Array, im: Float64Array, tb: ReturnType<typeof tables>): void {
  const N = re.length, { rev, cos, sin } = tb;
  for (let i = 0; i < N; i++) {
    const j = rev[i]!;
    if (j > i) { const tr = re[i]!; re[i] = re[j]!; re[j] = tr; const ti = im[i]!; im[i] = im[j]!; im[j] = ti; }
  }
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1, stepT = N / size;
    for (let i = 0; i < N; i += size) {
      for (let j = 0, k = 0; j < half; j++, k += stepT) {
        const c = cos[k]!, s = sin[k]!, l = i + j + half;
        const tr = re[l]! * c - im[l]! * s, ti = re[l]! * s + im[l]! * c;
        re[l] = re[i + j]! - tr; im[l] = im[i + j]! - ti;
        re[i + j] = re[i + j]! + tr; im[i + j] = im[i + j]! + ti;
      }
    }
  }
}

export interface SpectralOptions {
  /** FFT size, a power of two (default 1024). */
  size?: number | undefined;
  /** Most frames compared, spread evenly over the overlap (default 200). */
  frames?: number | undefined;
  /** Shift of b (see alignLag; default 0: pass the lag when the signals are not lined up). */
  lag?: number | undefined;
}

/**
 * Log-spectral distance in dB (0 = the same spectrum): per Hann-windowed frame, the root mean square of the
 * difference of the two power spectra in dB, averaged over the frames. Under ~1 dB is transparent, over ~6 dB is
 * clearly coloured.
 */
export function spectralDistance(a: Float32Array, b: Float32Array, opts: SpectralOptions = {}): number {
  const N = 1 << Math.round(Math.log2(Math.max(16, opts.size ?? 1024))), lag = opts.lag ?? 0;
  const [s, e] = overlap(a, b, lag);
  const L = e - s;
  if (L <= 0) return 0;
  const tb = tables(N), bins = (N >> 1) + 1;
  const ra = new Float64Array(N), ia = new Float64Array(N), rb = new Float64Array(N), ib = new Float64Array(N);
  const count = L <= N ? 1 : Math.min(opts.frames ?? 200, Math.floor((L - N) / (N >> 1)) + 1);
  const span = Math.max(0, L - N);
  const eps = 1e-10;
  let total = 0;
  for (let f = 0; f < count; f++) {
    const start = s + (count > 1 ? Math.round((span * f) / (count - 1)) : 0);
    for (let i = 0; i < N; i++) {
      const k = start + i, w = tb.hann[i]!;
      ra[i] = k < e ? a[k]! * w : 0; rb[i] = k < e ? b[k + lag]! * w : 0; ia[i] = 0; ib[i] = 0;
    }
    fft(ra, ia, tb); fft(rb, ib, tb);
    let d = 0;
    for (let k = 0; k < bins; k++) {
      const pa = ra[k]! * ra[k]! + ia[k]! * ia[k]!, pb = rb[k]! * rb[k]! + ib[k]! * ib[k]!;
      const x = 10 * Math.log10((pa + eps) / (pb + eps));
      d += x * x;
    }
    total += Math.sqrt(d / bins);
  }
  return total / count;
}

// ------------------------------------------------------------------ verdicts

export type Verdict = "identical" | "excellent" | "good" | "visible" | "poor";
/**
 * Lower bounds of each verdict. SSIM (0–1): identical ≥ 0.995, excellent ≥ 0.98, good ≥ 0.95, visible ≥ 0.88.
 * PSNR (dB): ≥ 50, ≥ 40, ≥ 35, ≥ 28. Audio SNR (dB): ≥ 60, ≥ 40, ≥ 30, ≥ 20. Below the last bound: poor.
 */
export const VERDICT_THRESHOLDS = {
  ssim: [0.995, 0.98, 0.95, 0.88],
  psnr: [50, 40, 35, 28],
  snr: [60, 40, 30, 20],
} as const;
const ORDER: readonly Verdict[] = ["identical", "excellent", "good", "visible", "poor"];
const rank = (v: number, th: readonly number[]): number => { let i = 0; while (i < th.length && !(v >= th[i]!)) i++; return i; };

/**
 * The word for a score. A number 0–1 is an SSIM, a larger number a PSNR in dB (Infinity: identical); an object may
 * give `ssim`, `psnr` and / or `snr` (audio), and the worst of them decides. See VERDICT_THRESHOLDS.
 */
export function verdict(score: number | { ssim?: number | null | undefined; psnr?: number | null | undefined; snr?: number | null | undefined }): Verdict {
  const s = typeof score === "number" ? (score <= 1 ? { ssim: score } : { psnr: score }) : score;
  let r = -1;
  if (s.ssim != null) r = Math.max(r, rank(s.ssim, VERDICT_THRESHOLDS.ssim));
  if (s.psnr != null) r = Math.max(r, rank(s.psnr, VERDICT_THRESHOLDS.psnr));
  if (s.snr != null) r = Math.max(r, rank(s.snr, VERDICT_THRESHOLDS.snr));
  return ORDER[Math.max(0, r)]!;
}

export interface Suggestion {
  /** "smaller": B is smaller · "larger": B is larger · "same": within 1 %. */
  kind: "smaller" | "larger" | "same";
  /** The quality verdict of B against A. */
  verdict: Verdict;
  /** Size change of B against A in whole percent (40 = 40 % smaller or larger). */
  percent: number;
  /** True when B is the better file to keep: smaller (or the same size) without a visible loss. */
  keepB: boolean;
  /** The sentence to show ("Same quality, 40% smaller"), in the current language. */
  text: string;
}

/** Turn sizes and a quality score into advice: `suggestion({ sizeA, sizeB, ssim })` → "Same quality, 40% smaller". */
export function suggestion(o: { sizeA: number; sizeB: number; ssim?: number | null | undefined; psnr?: number | null | undefined; snr?: number | null | undefined }): Suggestion {
  const v = verdict({ ssim: o.ssim, psnr: o.psnr, snr: o.snr });
  const diff = o.sizeA > 0 ? (o.sizeA - o.sizeB) / o.sizeA : 0;
  const p = Math.round(Math.abs(diff) * 100);
  const kind = Math.abs(diff) < 0.01 ? "same" : diff > 0 ? "smaller" : "larger";
  const fine = v === "identical" || v === "excellent";
  const text = kind === "same" ? (fine ? t`Same size, same quality` : t`Same size, lower quality`)
    : kind === "larger" ? (fine ? t`${p}% larger without better quality` : t`${p}% larger`)
    : v === "identical" || v === "excellent" ? t`Same quality, ${p}% smaller`
    : v === "good" ? t`Nearly the same quality, ${p}% smaller`
    : v === "visible" ? t`${p}% smaller, but the difference is visible`
    : t`${p}% smaller, with a clear loss of quality`;
  return { kind, verdict: v, percent: p, keepB: kind !== "larger" && (fine || v === "good"), text };
}

// ------------------------------------------------------------------ video and audio sources (browser)

export interface FrameScore { time: number; psnr: number; ssim: number }
export interface VideoComparison {
  /** PSNR in dB of the mean error over all compared frames (Infinity when all are equal). */
  psnr: number;
  /** Mean SSIM of the compared frames. */
  ssim: number;
  /** Each sampled frame: time in seconds, PSNR, SSIM. */
  perFrame: FrameScore[];
  /** Time in seconds of the frame with the lowest SSIM. */
  worst: number;
  /** Size the frames were compared at, and the compared duration (the shorter of the two). */
  width: number;
  height: number;
  duration: number;
}
export interface CompareVideoOptions {
  /** Frames compared, evenly spread (default 12). */
  samples?: number | undefined;
  /** Width the frames are compared at, px (default 320; B is scaled to A's frame). */
  size?: number | undefined;
  /** SSIM window (default 8). */
  window?: number | undefined;
  /** Called after each frame: fraction 0–1 and the frame's score. */
  onProgress?: ((fraction: number, frame: FrameScore) => void) | undefined;
  signal?: AbortSignal | undefined;
}

/** Compare two videos frame by frame: seek both to `samples` times, draw them at `size` px and score each pair. */
export async function compareVideos(a: VideoSource, b: VideoSource, opts: CompareVideoOptions = {}): Promise<VideoComparison> {
  const signal = opts.signal;
  const va = await openVideo(a, signal);
  let vb: Awaited<ReturnType<typeof openVideo>> | null = null;
  try {
    vb = await openVideo(b, signal);
    const [w, h] = fitSize(va.width, va.height, opts.size ?? 320);
    const ca = readCanvas(w, h), cb = readCanvas(w, h);
    const la = new Float32Array(w * h), lb = new Float32Array(w * h);
    const duration = Math.min(va.duration, vb.duration) || 0;
    const n = Math.max(1, Math.round(opts.samples ?? 12)), win = opts.window ?? 8;
    const perFrame: FrameScore[] = [];
    let sumMse = 0, sumSsim = 0;
    for (let i = 0; i < n; i++) {
      const time = duration ? Math.min(duration - 0.001, ((i + 0.5) * duration) / n) : 0;
      await seekTo(va.video, time, signal);
      await seekTo(vb.video, time, signal);
      checkAbort(signal);
      const A = grab(ca, va.video), B = grab(cb, vb.video);
      const m = mse(A, B);
      const s = ssimLuma(luma(A, la), luma(B, lb), w, h, win, Math.max(1, win >> 1));
      const f = { time, psnr: psnrOf(m), ssim: s };
      perFrame.push(f);
      sumMse += m; sumSsim += s;
      opts.onProgress?.((i + 1) / n, f);
    }
    let worst = perFrame[0]!;
    for (const f of perFrame) if (f.ssim < worst.ssim) worst = f;
    return { psnr: psnrOf(sumMse / n), ssim: sumSsim / n, perFrame, worst: worst.time, width: w, height: h, duration };
  } finally {
    va.close();
    vb?.close();
  }
}

/** Audio to compare: an encoded file, a decoded buffer, or mono samples (give `sampleRate`). */
export type AudioSource = Blob | ArrayBuffer | AudioBuffer | Float32Array;
export interface AudioComparison {
  /** SNR of B against A in dB, after lining them up. */
  snr: number;
  /** Log-spectral distance in dB (0 = the same spectrum). */
  spectral: number;
  /** Shift of B against A in samples and in milliseconds (positive: B starts later). */
  lag: number;
  lagMs: number;
  sampleRate: number;
  /** Duration of the shorter one, seconds. */
  duration: number;
  /** Loudness (RMS) of each. */
  rmsA: number;
  rmsB: number;
  /** Volumes (0–1) that play A and B at the same loudness: the louder one is turned down. */
  levels: { a: number; b: number };
}

/** Mono samples of a decoded buffer (channels averaged). */
export function monoOf(buf: AudioBuffer): Float32Array {
  const n = buf.numberOfChannels;
  if (n === 1) return buf.getChannelData(0);
  const out = new Float32Array(buf.length);
  for (let c = 0; c < n; c++) { const d = buf.getChannelData(c); for (let i = 0; i < out.length; i++) out[i] = out[i]! + d[i]! / n; }
  return out;
}

/** Decode audio to mono samples at `sampleRate` (default 48000; both sides resampled to it). */
export async function decodeMono(src: AudioSource, sampleRate = 48000): Promise<Float32Array> {
  if (src instanceof Float32Array) return src;
  if (typeof (src as AudioBuffer).getChannelData === "function") return monoOf(src as AudioBuffer);
  const data = src instanceof Blob ? await src.arrayBuffer() : (src as ArrayBuffer).slice(0);
  const g = globalThis as unknown as { OfflineAudioContext?: typeof OfflineAudioContext; webkitOfflineAudioContext?: typeof OfflineAudioContext };
  const Ctx = g.OfflineAudioContext ?? g.webkitOfflineAudioContext;
  if (!Ctx) throw new Error("No Web Audio");
  return monoOf(await new Ctx(1, 1, sampleRate).decodeAudioData(data));
}

/** Decode two sounds, line them up and compare: SNR, spectral distance, shift and level-matched volumes. */
export async function compareAudio(a: AudioSource, b: AudioSource, opts: AlignOptions & { sampleRate?: number | undefined; signal?: AbortSignal | undefined } = {}): Promise<AudioComparison> {
  const rate = opts.sampleRate ?? 48000;
  const A = await decodeMono(a, rate);
  checkAbort(opts.signal);
  const B = await decodeMono(b, rate);
  checkAbort(opts.signal);
  await breathe();
  const lag = alignLag(A, B, { maxLag: opts.maxLag ?? Math.round(rate * 0.1), budget: opts.budget });
  const snr = audioSnr(A, B, { lag });
  const spectral = spectralDistance(A, B, { lag });
  const rmsA = rms(A), rmsB = rms(B);
  const levels = rmsA > rmsB ? { a: rmsA ? rmsB / rmsA : 1, b: 1 } : { a: 1, b: rmsB ? rmsA / rmsB : 1 };
  return { snr, spectral, lag, lagMs: (lag / rate) * 1000, sampleRate: rate, duration: Math.min(A.length, B.length) / rate, rmsA, rmsB, levels };
}
