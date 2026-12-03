// Noise reduction (spectral): every 11 ms the spectrum (linked over the channels) is compared with a noise profile and
// each bin gets a gain (decision-directed Wiener: the a-priori SNR is smoothed over time, so the leftover noise does not
// twinkle as "musical noise"), over-subtraction for a cleaner result, a spectral floor (`amount` dB: never more cut,
// the rest of the noise stays natural) and a 3-bin smoothing. The profile is tracked automatically (each bin follows the
// quiet moments: down quickly, up by at most 3 dB/s, so speech never becomes "noise"), or learned: command
// { cmd: "learn", on: true } while only noise plays, { on: false } to keep it (mode "learned" uses it).
// Latency: one frame (2048 samples at 48 kHz).
import { defineAudioEffect } from "../effect.ts";
import { spectralEffect } from "../spectral.ts";

export interface NoiseReductionParams { amount: number; oversub: number; smoothing: number; mode: "auto" | "learned" }
interface NrState {
  K: number; t: number; S: Float64Array; nz: Float64Array; prof: Float64Array; acc: Float64Array; an: number; learning: boolean; has: boolean;
  gp: Float64Array; yp: Float64Array; g: Float64Array; cmd: { cmd: string; on?: boolean } | undefined; info: Record<string, unknown>;
}

/** One STFT frame of noise reduction; returns the frame's reduction in dB (≤ 0). State in `st` (start with {}). */
export function noiseReductionFrame(re: Float64Array[], im: Float64Array[], C: number, N: number, p: NoiseReductionParams, st: Partial<NrState>, fps: number): number {
  const K = N / 2 + 1;
  if (st.K !== K) {
    st.K = K; st.t = 0; st.S = new Float64Array(K); st.nz = new Float64Array(K); st.prof = new Float64Array(K); st.acc = new Float64Array(K);
    st.an = 0; st.learning ??= false; st.has = false; st.gp = new Float64Array(K).fill(1); st.yp = new Float64Array(K); st.g = new Float64Array(K);
  }
  const s = st as NrState, S = s.S, nz = s.nz, gp = s.gp, yp = s.yp, g = s.g;
  if (s.cmd) {
    if (s.cmd.cmd === "learn") {
      if (s.cmd.on) { s.learning = true; s.acc.fill(0); s.an = 0; }
      else if (s.learning) { s.learning = false; if (s.an) { for (let k = 0; k < K; k++) s.prof[k] = s.acc[k]! / s.an; s.has = true; } }
    } else if (s.cmd.cmd === "reset") { s.t = 0; s.has = false; s.learning = false; }
    s.cmd = undefined;
  }
  const up = Math.pow(10, 0.3 / fps), floor = Math.pow(10, -Math.max(0, p.amount) / 20), os = Math.max(1, p.oversub);
  const al = 0.9 + 0.09 * Math.min(1, Math.max(0, p.smoothing)), useProf = p.mode === "learned" && s.has;
  let pin = 0, pout = 0;
  for (let k = 0; k < K; k++) {
    let P = 0;
    for (let c = 0; c < C; c++) P += re[c]![k]! * re[c]![k]! + im[c]![k]! * im[c]![k]!;
    P /= C;
    if (s.learning) s.acc[k] = s.acc[k]! + P;
    // automatic profile: a smoothed periodogram, followed down at once and up slowly
    S[k] = s.t ? 0.7 * S[k]! + 0.3 * P : P;
    nz[k] = !s.t || S[k]! < nz[k]! ? S[k]! : nz[k]! * up;
    const noise = (useProf ? s.prof[k]! : nz[k]! * 1.6) * os + 1e-20;
    const y = P / noise, xi = al * gp[k]! * gp[k]! * yp[k]! + (1 - al) * Math.max(0, y - 1);
    g[k] = xi / (1 + xi);
    yp[k] = y;
    pin += P;
  }
  if (s.learning) s.an++;
  s.t++;
  // smooth over neighbouring bins, floor, apply (mirror bins for the real signal)
  let prev = g[0]!;
  for (let k = 0; k < K; k++) {
    const cur = g[k]!, nx = k + 1 < K ? g[k + 1]! : cur, v = Math.max(floor, 0.25 * prev + 0.5 * cur + 0.25 * nx);
    prev = cur; gp[k] = v;
    let P = 0;
    for (let c = 0; c < C; c++) {
      const r = re[c]!, i = im[c]!;
      P += r[k]! * r[k]! + i[k]! * i[k]!;
      r[k] = r[k]! * v; i[k] = i[k]! * v;
      if (k > 0 && k < N / 2) { r[N - k] = r[N - k]! * v; i[N - k] = i[N - k]! * v; }
    }
    pout += P / C * v * v;
  }
  const red = pin > 0 ? 10 * Math.log10(Math.max(1e-12, pout / pin)) : 0;
  s.info = { learning: s.learning, learned: s.has, reduction: red };
  return red;
}

export const noiseReduction = defineAudioEffect<NoiseReductionParams>({
  type: "noise-reduction",
  label: "Noise reduction",
  group: "speech",
  desc: "Removes steady background noise (hiss, fans, room tone) and keeps the voice natural.",
  defaults: { amount: 12, oversub: 2, smoothing: 0.8, mode: "auto" },
  params: {
    amount: { min: 0, max: 40, step: 0.5, unit: "dB", label: "Reduction" },
    oversub: { min: 1, max: 4, step: 0.1, unit: "×", label: "Strength" },
    smoothing: { min: 0, max: 1, step: 0.01, label: "Smoothing" },
    mode: { kind: "choice", options: ["auto", "learned"], labels: ["Automatic", "Learned profile"] },
  },
  identity: (p) => p.amount <= 0,
  tail: () => 0.05,
  create: (ctx, p) => spectralEffect(ctx, "noise-reduction", { noiseReductionFrame }, p),
});
