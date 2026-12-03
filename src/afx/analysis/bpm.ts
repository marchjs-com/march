// Tempo detection: an onset-strength envelope (half-wave-rectified log-spectral flux, 200 frames per second), its
// autocorrelation, and a comb over the first four beat multiples scored at fractional lags (0.05 BPM steps, so the
// estimate is not tied to the frame grid). Octave errors (half / double tempo score alike on a steady pattern) are
// settled by a log-normal tempo prior around 120 BPM (σ one octave). Beats: the best phase of that period, each beat
// snapped to the nearest onset peak. Pure.
//   detectBpm(mono, 44100) → { bpm: 120.0, confidence: 0.9, beats: [0.02, 0.52, …] }
import { fftInPlace, makeWindow, pow2 } from "./spectrogram.ts";

/** Detected tempo. @tr Algılanan tempo. */
export interface BpmResult {
  bpm: number;
  /** 0–1: how much the best tempo stands out. */
  confidence: number;
  /** Beat times in seconds. */
  beats: number[];
}
/** Tempo search range. @tr Tempo arama aralığı. */
export interface BpmOptions { min?: number | undefined; max?: number | undefined }

/** Onset strength (positive log-spectral flux, mean-removed) and its frame rate. @tr Başlangıç gücü zarfı. */
export function onsetStrength(mono: Float32Array, sampleRate: number): { env: Float32Array; fps: number; offset: number } {
  const hop = Math.max(1, Math.round(sampleRate / 200)), N = pow2(sampleRate * 0.02), H = N / 2;
  const win = makeWindow("hann", N), re = new Float64Array(N), im = new Float64Array(N);
  const frames = Math.max(0, Math.floor((mono.length - N) / hop) + 1), env = new Float32Array(frames);
  let prev = new Float64Array(H + 1), cur = new Float64Array(H + 1);
  for (let f = 0; f < frames; f++) {
    const at = f * hop;
    for (let i = 0; i < N; i++) { re[i] = mono[at + i]! * win[i]!; im[i] = 0; }
    fftInPlace(re, im);
    let flux = 0;
    for (let k = 1; k <= H; k++) {
      const v = Math.log(1 + 1000 * Math.sqrt(re[k]! * re[k]! + im[k]! * im[k]!));
      cur[k] = v;
      if (f > 0 && v > prev[k]!) flux += v - prev[k]!;
    }
    env[f] = flux;
    const t = prev; prev = cur; cur = t;
  }
  // remove the local mean (about 0.25 s), keep the rises
  const w = 25, out = new Float32Array(frames);
  let acc = 0;
  for (let i = 0; i < frames + w; i++) {
    if (i < frames) acc += env[i]!;
    if (i - 2 * w - 1 >= 0) acc -= env[i - 2 * w - 1]!;
    const c = i - w;
    if (c >= 0 && c < frames) {
      const lo = Math.max(0, c - w), hi = Math.min(frames - 1, c + w);
      out[c] = Math.max(0, env[c]! - acc / (hi - lo + 1));
    }
  }
  // a frame's flux is the click entering the window's later half: about 3/4 of a window after the frame start
  return { env: out, fps: sampleRate / hop, offset: (N * 0.75) / sampleRate };
}

/** Tempo, confidence and beat times of a mono signal (60–200 BPM by default). @tr Bir sinyalin temposu ve vuruşları. */
export function detectBpm(mono: Float32Array, sampleRate: number, o: BpmOptions = {}): BpmResult {
  const lo = Math.max(20, o.min ?? 60), hi = Math.max(lo + 1, o.max ?? 200);
  const { env: raw, fps, offset } = onsetStrength(mono, sampleRate), n = raw.length;
  if (n < 8) return { bpm: 0, confidence: 0, beats: [] };
  // light smoothing: the comb reads the autocorrelation between frames
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) env[i] = 0.25 * (raw[i - 1] ?? 0) + 0.5 * raw[i]! + 0.25 * (raw[i + 1] ?? 0);
  const maxLag = Math.min(n - 2, Math.ceil(fps * 60 / lo * 4) + 2), acf = new Float64Array(maxLag + 1);
  for (let l = 0; l <= maxLag; l++) {
    let s = 0;
    for (let i = 0; i + l < n; i++) s += env[i]! * env[i + l]!;
    acf[l] = s / (n - l);
  }
  if (!(acf[0]! > 0)) return { bpm: 0, confidence: 0, beats: [] };
  const at = (x: number): number => { const i = Math.floor(x), f = x - i; return i + 1 > maxLag ? 0 : acf[i]! * (1 - f) + acf[i + 1]! * f; };
  const STEP = 0.05, count = Math.floor((hi - lo) / STEP) + 1, score = new Float64Array(count);
  let best = 0;
  for (let j = 0; j < count; j++) {
    const b = lo + j * STEP, T = 60 * fps / b;
    let s = 0, m = 0;
    for (let k = 1; k <= 4; k++) if (k * T < maxLag) { s += at(k * T); m++; }
    const z = Math.log2(b / 120);
    score[j] = m ? (s / m) * Math.exp(-0.5 * z * z) : 0;
    if (score[j]! > score[best]!) best = j;
  }
  // parabolic refinement between grid steps
  let bpm = lo + best * STEP;
  if (best > 0 && best < count - 1) {
    const a = score[best - 1]!, b = score[best]!, c = score[best + 1]!, d = a - 2 * b + c;
    if (d < 0) bpm += STEP * Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / d));
  }
  let mean = 0;
  for (let j = 0; j < count; j++) mean += score[j]!;
  mean /= count;
  const top = score[best]!, confidence = top > 0 ? Math.max(0, Math.min(1, (top - mean) / top)) : 0;
  // beats: best phase of the period, then each beat snapped to the strongest onset within ±10 % of a period
  const P = 60 * fps / bpm;
  let phase = 0, phaseScore = -1;
  for (let ph = 0; ph < P; ph += 0.5) {
    let s = 0;
    for (let x = ph; x < n; x += P) s += env[Math.round(x)] ?? 0;
    if (s > phaseScore) { phaseScore = s; phase = ph; }
  }
  const beats: number[] = [], r = Math.max(1, Math.round(P * 0.1));
  for (let x = phase; x < n; x += P) {
    const c = Math.round(x);
    let bi = c, bv = -1;
    for (let i = Math.max(0, c - r); i <= Math.min(n - 1, c + r); i++) if (raw[i]! > bv) { bv = raw[i]!; bi = i; }
    beats.push(Math.max(0, bi / fps + offset));
  }
  return { bpm: Math.round(bpm * 100) / 100, confidence, beats };
}
