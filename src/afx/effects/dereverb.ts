// Dereverb (simple): late reverberation is the sound of a moment ago, decaying at the room's rate. Each bin keeps a
// decaying envelope of its power (60 dB over `time` seconds); what was there `early` ms ago, decayed by that much, is
// the estimate of the late reverb now, and it is subtracted (power, floored at `amount` dB). Direct sound and early
// reflections stay; the tail between words shrinks. Latency: one frame (2048 samples at 48 kHz).
import { defineAudioEffect } from "../effect.ts";
import { spectralEffect } from "../spectral.ts";

export interface DereverbParams { amount: number; time: number; early: number }
interface DrState { K: number; E: Float64Array; g: Float64Array }

/** One STFT frame of late-reverb suppression; returns the frame's reduction in dB (≤ 0). */
export function dereverbFrame(re: Float64Array[], im: Float64Array[], C: number, N: number, p: DereverbParams, st: Partial<DrState>, fps: number): number {
  const K = N / 2 + 1;
  if (st.K !== K) { st.K = K; st.E = new Float64Array(K); st.g = new Float64Array(K); }
  const s = st as DrState, E = s.E, g = s.g;
  // power decay per frame for a 60 dB fall over `time`; the late part starts `early` ms after the direct sound
  const d = Math.pow(10, -6 / (Math.max(0.1, p.time) * fps)), late = Math.pow(d, Math.max(0.005, p.early / 1000) * fps);
  const floor = Math.pow(10, -Math.max(0, p.amount) / 10);
  let pin = 0, pout = 0;
  for (let k = 0; k < K; k++) {
    let P = 0;
    for (let c = 0; c < C; c++) P += re[c]![k]! * re[c]![k]! + im[c]![k]! * im[c]![k]!;
    P /= C;
    const R = E[k]! * late;
    g[k] = P > 0 ? Math.max(floor, 1 - R / P) : 1;
    E[k] = Math.max(P, E[k]! * d);
    pin += P;
  }
  let prev = g[0]!;
  for (let k = 0; k < K; k++) {
    const cur = g[k]!, nx = k + 1 < K ? g[k + 1]! : cur, v = Math.sqrt(0.25 * prev + 0.5 * cur + 0.25 * nx);
    prev = cur;
    let P = 0;
    for (let c = 0; c < C; c++) {
      const r = re[c]!, i = im[c]!;
      P += r[k]! * r[k]! + i[k]! * i[k]!;
      r[k] = r[k]! * v; i[k] = i[k]! * v;
      if (k > 0 && k < N / 2) { r[N - k] = r[N - k]! * v; i[N - k] = i[N - k]! * v; }
    }
    pout += P / C * v * v;
  }
  return pin > 0 ? 10 * Math.log10(Math.max(1e-12, pout / pin)) : 0;
}

export const dereverb = defineAudioEffect<DereverbParams>({
  type: "dereverb",
  label: "Dereverb",
  group: "speech",
  desc: "Dries up a roomy recording: shortens the reverb tail between words.",
  defaults: { amount: 12, time: 0.8, early: 50 },
  params: {
    amount: { min: 0, max: 30, step: 0.5, unit: "dB", label: "Reduction" },
    time: { min: 0.2, max: 4, step: 0.05, unit: "s", log: true, label: "Room decay" },
    early: { min: 20, max: 150, step: 1, unit: "ms", label: "Keep early" },
  },
  identity: (p) => p.amount <= 0,
  tail: () => 0.05,
  create: (ctx, p) => spectralEffect(ctx, "dereverb", { dereverbFrame }, p),
});
