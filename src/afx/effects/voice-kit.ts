// Shared DSP of the pitch and voice worklets (pitch shift, formant, pitch correct, chipmunk, giant): an FFT, YIN pitch
// detection, a granular pitch shifter and a cepstral formant warp. Each helper is a plain self-contained function; the
// worklets embed them through the helpers map and hand them to their core as the `h` argument (a core never names
// another function: minified names would not match), so node tests run the exact worklet code.
//   blockEffect(ctx, "pitch-shift", { pitchShiftDsp }, voiceKit, p)
import type { EffectNode } from "../effect.ts";
import { workletNode, type Helpers } from "../worklet.ts";

/** In-place radix-2 complex FFT (length a power of two); the inverse scales by 1/n. */
export function fft(re: Float64Array, im: Float64Array, inv: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, ang = ((inv ? 2 : -2) * Math.PI) / len;
    for (let k = 0; k < h; k++) {
      const cr = Math.cos(ang * k), ci = Math.sin(ang * k);
      for (let i = k; i < n; i += len) {
        const b = i + h, xr = re[b]! * cr - im[b]! * ci, xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[i]! - xr; im[b] = im[i]! - xi; re[i] = re[i]! + xr; im[i] = im[i]! + xi;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] = re[i]! / n; im[i] = im[i]! / n; }
}

/** YIN fundamental in Hz of x[from … from + w + lag) (0: unvoiced or silent); `d` is scratch of at least sr / fmin + 2. */
export function yin(x: ArrayLike<number>, from: number, w: number, sr: number, fmin: number, fmax: number, thr: number, d: Float64Array): number {
  const tmax = Math.min(d.length - 2, Math.floor(sr / fmin), x.length - from - w - 1), tmin = Math.max(2, Math.floor(sr / fmax));
  if (tmax <= tmin) return 0;
  let e = 0;
  for (let i = 0; i < w; i++) e += x[from + i]! * x[from + i]!;
  if (e / w < 1e-7) return 0;
  // cumulative mean normalised difference
  let run = 0;
  d[0] = 1;
  for (let t = 1; t <= tmax + 1; t++) {
    let s = 0;
    for (let i = 0; i < w; i++) { const v = x[from + i]! - x[from + i + t]!; s += v * v; }
    run += s;
    d[t] = run > 0 ? (s * t) / run : 1;
  }
  let tau = -1;
  for (let t = tmin; t <= tmax; t++) {
    if (d[t]! < thr) { while (t < tmax && d[t + 1]! < d[t]!) t++; tau = t; break; }
  }
  if (tau < 0) return 0;
  const a = d[tau - 1]!, b = d[tau]!, c = d[tau + 1]!, den = a + c - 2 * b;
  return sr / (tau + (den > 0 ? (a - c) / (2 * den) : 0));
}

/** State of grainShift (start with {}). */
export interface GrainState { b?: Float32Array; w?: number; ph?: number }

/** Granular pitch shifter for one channel: two read heads half a window apart sweep a delay line at `ratio` × the
 *  write speed, cross-faded with sin² weights (they sum to 1); each head jumps back where its weight is 0. */
export function grainShift(x: Float32Array | undefined, y: Float32Array, n: number, ratio: number, win: number, s: GrainState): void {
  const b = (s.b ??= new Float32Array(32768)), m = b.length - 1, W = Math.max(64, Math.min(win, m - 8)); // worklet core: self-contained, no imports
  let w = s.w ?? 0, ph = s.ph ?? 0;
  if (Math.abs(ratio - 1) < 1e-6) {
    for (let i = 0; i < n; i++) { const v = x ? x[i]! : 0; b[w] = v; w = (w + 1) & m; y[i] = v; }
    s.w = w; return;
  }
  const step = (1 - ratio) / W;
  for (let i = 0; i < n; i++) {
    b[w] = x ? x[i]! : 0;
    ph += step; ph -= Math.floor(ph);
    const p2 = ph < 0.5 ? ph + 0.5 : ph - 0.5;
    const ga = Math.sin(Math.PI * ph) ** 2;
    let pos = w - (ph * W + 1), i0 = Math.floor(pos), f = pos - i0;
    const va = b[i0 & m]! * (1 - f) + b[(i0 + 1) & m]! * f;
    pos = w - (p2 * W + 1); i0 = Math.floor(pos); f = pos - i0;
    const vb = b[i0 & m]! * (1 - f) + b[(i0 + 1) & m]! * f;
    y[i] = va * ga + vb * (1 - ga);
    w = (w + 1) & m;
  }
  s.w = w; s.ph = ph;
}

/** State of formantWarp (start with {}). */
export interface FormantState { N?: number; k?: number; fi?: Float32Array; fo?: Float32Array; win?: Float32Array; re?: Float64Array; im?: Float64Array; cr?: Float64Array; ci?: Float64Array }

/** Spectral-envelope warp for one channel (x may be y): STFT (1024 at ≤ 48 kHz, hop N/4, Hann²), cepstral envelope
 *  (low-quefrency lifter), every bin scaled by env(f / alpha) / env(f): the harmonics stay, the formants move by
 *  `alpha`. Latency N samples. */
export function formantWarp(x: Float32Array | undefined, y: Float32Array, n: number, alpha: number, s: FormantState, sr: number,
  fft: (re: Float64Array, im: Float64Array, inv: boolean) => void): void {
  const N = sr > 50000 ? 2048 : 1024, H = N >> 2, half = N >> 1;
  if (s.N !== N) {
    s.N = N; s.k = 0; s.fi = new Float32Array(N); s.fo = new Float32Array(N); s.win = new Float32Array(N);
    s.re = new Float64Array(N); s.im = new Float64Array(N); s.cr = new Float64Array(N); s.ci = new Float64Array(N);
    for (let j = 0; j < N; j++) s.win[j] = 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / N);
  }
  const fi = s.fi!, fo = s.fo!, win = s.win!, re = s.re!, im = s.im!, cr = s.cr!, ci = s.ci!;
  const lift = Math.max(8, Math.round(sr * 0.0012)), a = Math.max(0.25, Math.min(4, alpha)); // worklet core: self-contained, no imports
  let k = s.k!;
  for (let i = 0; i < n; i++) {
    fi[N - H + k] = x ? x[i]! : 0;
    y[i] = fo[k]!;
    if (++k < H) continue;
    k = 0;
    for (let j = 0; j < N; j++) { re[j] = fi[j]! * win[j]!; im[j] = 0; }
    fft(re, im, false);
    for (let j = 0; j < N; j++) { cr[j] = Math.log(Math.hypot(re[j]!, im[j]!) + 1e-9); ci[j] = 0; }
    fft(cr, ci, false);
    for (let j = lift + 1; j < N - lift; j++) { cr[j] = 0; ci[j] = 0; }
    fft(cr, ci, true); // cr: log envelope
    for (let j = 0; j <= half; j++) {
      const u = Math.min(half, j / a), u0 = Math.floor(u), f = u - u0;
      const e = u0 >= half ? cr[half]! : cr[u0]! * (1 - f) + cr[u0 + 1]! * f;
      ci[j] = Math.exp(Math.max(-3.5, Math.min(2.1, e - cr[j]!))); // worklet core: self-contained, no imports
    }
    for (let j = 0; j <= half; j++) {
      const g = ci[j]!;
      re[j] = re[j]! * g; im[j] = im[j]! * g;
      if (j > 0 && j < half) { re[N - j] = re[N - j]! * g; im[N - j] = im[N - j]! * g; }
    }
    fft(re, im, true);
    fo.copyWithin(0, H); fo.fill(0, N - H);
    for (let j = 0; j < N; j++) fo[j] = fo[j]! + (re[j]! * win[j]!) / 1.5;
    fi.copyWithin(0, H);
  }
  s.k = k;
}

/** The helpers by the names the worklets call them. */
export const voiceKit = { fft, yin, grainShift, formantWarp };
export type VoiceKit = typeof voiceKit;

/** Pitch + formant voice core (chipmunk, giant): shift by `pitch` semitones, then put the formants `formant`
 *  semitones from where they were (the granular shift moved them with the pitch). */
export function voiceDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: { pitch: number; formant: number }, st: { g?: GrainState[]; f?: FormantState[] }, sr: number, h: VoiceKit): void {
  const r = Math.pow(2, p.pitch / 12), a = Math.pow(2, (p.formant - p.pitch) / 12), win = Math.round(sr * 0.05);
  const g = (st.g ??= []), f = (st.f ??= []);
  for (let c = 0; c < outs.length; c++) {
    const y = outs[c]!;
    h.grainShift(ins[c] ?? ins[0], y, n, r, win, (g[c] ??= {}));
    if (Math.abs(a - 1) > 1e-3) h.formantWarp(y, y, n, a, (f[c] ??= {}), sr, h.fft);
  }
}

/** A block DSP core: fills `outs` from `ins` (a missing input is silence); `st.read`, when set, is posted ~10×/s. */
export type BlockDsp<P> = (ins: readonly Float32Array[], outs: Float32Array[], n: number, p: P, st: never, sr: number, h: never) => void;

/** Processor class calling one core with the given helpers; params arrive by message. */
export const blockProcessor = (core: string, helpers: readonly string[]): string => `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.s = {}; this.h = { ${helpers.join(", ")} }; this.k = 0;
    this.port.onmessage = (e) => { this.p = e.data; };
  }
  process(ins, outs) {
    const o = outs[0];
    if (!o || !o.length) return true;
    const n = o[0].length;
    ${core}(ins[0] || [], o, n, this.p, this.s, sampleRate, this.h);
    if (this.s.read !== undefined && (this.k += n) >= sampleRate / 10) { this.k = 0; this.port.postMessage(this.s.read); }
    return true;
  }
}`;

/** A worklet effect around one block core: set() posts the params, read() returns the latest posted reading. */
export async function blockEffect<P extends object>(ctx: BaseAudioContext, type: string, core: Readonly<Record<string, BlockDsp<P>>>, helpers: Helpers, p: P): Promise<EffectNode<P> & { worklet: AudioWorkletNode }> {
  const name = Object.keys(core)[0]!;
  const n = await workletNode(ctx, `m-${type}`, { ...helpers, ...core } as Helpers, blockProcessor(name, Object.keys(helpers)),
    { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
  let last: Record<string, unknown> = {};
  n.port.onmessage = (e: MessageEvent) => { if (e.data && typeof e.data === "object") last = e.data as Record<string, unknown>; };
  return {
    input: n, output: n, worklet: n,
    set: (q) => n.port.postMessage(q),
    read: () => last,
    dispose: () => { n.port.onmessage = null; n.disconnect(); },
  };
}
