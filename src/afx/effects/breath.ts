// Breath control: breaths and mouth noise between words are quieter than the voice and noise-like (a flat spectrum),
// where voiced speech is a few strong harmonics. Each frame measures its level and spectral flatness (500 Hz – 8 kHz);
// a frame that is flat, `threshold` dB or more under the recent speech level (and not silence) is ducked by `amount` dB,
// with a short glide (20 ms down, 60 ms up). Latency: one frame (2048 samples at 48 kHz).
import { defineAudioEffect } from "../effect.ts";
import { spectralEffect } from "../spectral.ts";

export interface BreathParams { amount: number; threshold: number; sensitivity: number }
interface BrState { sp: number; g: number; sm: Float64Array; info: Record<string, unknown> }

/** One STFT frame of breath ducking; returns the gain applied in dB (≤ 0). */
export function breathFrame(re: Float64Array[], im: Float64Array[], C: number, N: number, p: BreathParams, st: Partial<BrState>, fps: number): number {
  const K = N / 2 + 1;
  if (!st.sm || st.sm.length !== K) { st.sm = new Float64Array(K); st.sp ??= -120; st.g ??= 0; }
  const s = st as BrState, sm = s.sm;
  let tot = 0;
  for (let k = 0; k < K; k++) {
    let P = 0;
    for (let c = 0; c < C; c++) P += re[c]![k]! * re[c]![k]! + im[c]![k]! * im[c]![k]!;
    sm[k] = P / C; tot += P / C;
  }
  // level relative to a full-scale sine (Hann frame), dB
  const lvl = 10 * Math.log10(Math.max(1e-30, tot) / (N * N / 16));
  // flatness of a 5-bin smoothed spectrum over the speech band
  const sr = fps * N / 4, lo = Math.max(2, Math.floor(500 * N / sr)), hi = Math.min(K - 3, Math.ceil(8000 * N / sr));
  let lg = 0, ar = 0, m = 0;
  for (let k = lo; k <= hi; k++) {
    const v = (sm[k - 2]! + sm[k - 1]! + sm[k]! + sm[k + 1]! + sm[k + 2]!) / 5 + 1e-30;
    lg += Math.log(v); ar += v; m++;
  }
  const flat = m ? Math.exp(lg / m) / (ar / m) : 0;
  // speech level: peaks of the non-flat frames, falling 3 dB/s
  if (flat < p.sensitivity && lvl > s.sp) s.sp = lvl; else s.sp -= 3 / fps;
  const breath = flat >= p.sensitivity && lvl < s.sp - Math.abs(p.threshold) && lvl > s.sp - 60 && lvl > -90;
  const want = breath ? -Math.max(0, p.amount) : 0;
  const k1 = want < s.g ? 1 - Math.exp(-1 / (0.02 * fps)) : 1 - Math.exp(-1 / (0.06 * fps));
  s.g += (want - s.g) * k1;
  const v = Math.pow(10, s.g / 20);
  for (let c = 0; c < C; c++) { const r = re[c]!, i = im[c]!; for (let k = 0; k < N; k++) { r[k] = r[k]! * v; i[k] = i[k]! * v; } }
  s.info = { breath, flatness: flat, level: lvl };
  return s.g;
}

export const breath = defineAudioEffect<BreathParams>({
  type: "breath",
  label: "Breath control",
  group: "speech",
  desc: "Turns down breaths and mouth noise between words.",
  defaults: { amount: 12, threshold: 18, sensitivity: 0.45 },
  params: {
    amount: { min: 0, max: 40, step: 0.5, unit: "dB", label: "Reduction" },
    threshold: { min: 6, max: 40, step: 0.5, unit: "dB", label: "Below the voice by" },
    sensitivity: { min: 0.1, max: 0.9, step: 0.01, label: "Noisiness" },
  },
  identity: (p) => p.amount <= 0,
  tail: () => 0.05,
  create: (ctx, p) => spectralEffect(ctx, "breath", { breathFrame }, p),
});
