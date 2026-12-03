// Ear safety (accessibility): a hard ceiling plus a slow loudness cap, for hearing protection on headphones. Levels are
// set in approximate dB SPL through a calibration (the SPL a full-scale signal plays at; ~100 dB on typical headphones at
// full volume): peak ceiling dBFS = maxLevel − calibration, loudness cap LUFS = average − calibration. The momentary
// loudness (BS.1770, `lufsMeter`) of the input drives a slow gain (down over ~1 s, back up over `release`), then the
// brickwall limiter (`limiterDsp`, true peak, 5 ms look-ahead) guarantees no sample over the ceiling. The SPL mapping
// is only as good as the calibration: an approximation, not a measurement.
import { defineAudioEffect } from "../effect.ts";
import { workletNode } from "../worklet.ts";
import { envelope, type Envelope } from "./envelope.ts";
import { limiterDsp, type LimiterParams } from "./limiter.ts";
import { lufsMeter, type LufsMeter } from "./loudness.ts";

export interface EarSafetyParams { maxLevel: number; average: number; calibration: number; release: number }
/** Helpers the core is handed (it never names a module function). */
export type EarHelpers = Envelope & { limiterDsp: typeof limiterDsp; lufsMeter: typeof lufsMeter };
interface EarState { m: LufsMeter; g: number; lim: object; lp: LimiterParams; t: Float32Array[]; M: number }

/** Ceiling (dBFS) and loudness cap (LUFS) of a setting. @tr Bir ayarın tavanı ve ses yüksekliği sınırı. */
export function earSafetyLevels(p: EarSafetyParams): { ceiling: number; cap: number } {
  return { ceiling: Math.min(0, p.maxLevel - p.calibration), cap: Math.min(0, p.average - p.calibration) };
}

/** One block: slow loudness cap, then the peak limiter. Returns the total gain change in dB (≤ 0). */
export function earSafetyDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: EarSafetyParams, st: Partial<EarState>, sr: number, h: EarHelpers): number {
  const l = ins[0];
  if (!l) { for (const y of outs) y.fill(0); return 0; }
  const m = st.m ??= h.lufsMeter(sr);
  m.push(l.subarray(0, n), ins[1]?.subarray(0, n));
  const ceiling = Math.min(0, p.maxLevel - p.calibration), cap = p.average - p.calibration, M = m.momentary();
  st.M = M;
  const g0 = st.g ?? 0, want = M > -70 ? Math.min(0, cap - M) : g0;
  const tau = want < g0 ? 1 : Math.max(0.5, p.release), g1 = want + (g0 - want) * Math.exp(-n / (tau * sr));
  st.g = g1;
  const t = st.t && st.t.length === outs.length && st.t[0]!.length >= n ? st.t : (st.t = outs.map(() => new Float32Array(Math.max(128, n))));
  const a = Math.pow(10, g0 / 20), d = (Math.pow(10, g1 / 20) - a) / n;
  for (let c = 0; c < outs.length; c++) {
    const x = ins[c] ?? l, y = t[c]!;
    for (let i = 0; i < n; i++) y[i] = x[i]! * (a + d * (i + 1));
  }
  const lp = st.lp ??= { ceiling, release: 0.08, lookahead: 5, truePeak: true };
  lp.ceiling = ceiling;
  const red = h.limiterDsp(t, outs, n, lp, (st.lim ??= {}) as never, sr, h);
  return g1 + red;
}

const PROC = `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.s = {}; this.r = 0; this.k = 0;
    this.h = { envCoef, peakLevel, follow, applyGain, limiterDsp, lufsMeter };
    this.port.onmessage = (e) => { this.p = e.data; };
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!i || !i.length || !o || !o.length) return true;
    const r = earSafetyDsp(i, o, o[0].length, this.p, this.s, sampleRate, this.h);
    if (r < this.r) this.r = r;
    if ((this.k += o[0].length) >= sampleRate / 20) { this.port.postMessage({ reduction: this.r, momentary: this.s.M, gain: this.s.g }); this.r = 0; this.k = 0; }
    return true;
  }
}`;

export const earSafety = defineAudioEffect<EarSafetyParams>({
  type: "ear-safety",
  label: "Ear safety",
  group: "access",
  desc: "Caps peaks and long-term loudness to protect hearing.",
  defaults: { maxLevel: 85, average: 75, calibration: 100, release: 5 },
  params: {
    maxLevel: { min: 60, max: 100, step: 1, unit: "dB SPL", label: "Peak limit" },
    average: { min: 50, max: 90, step: 1, unit: "dB SPL", label: "Loudness limit" },
    calibration: { min: 80, max: 120, step: 1, unit: "dB SPL", label: "Full-scale level" },
    release: { min: 1, max: 30, step: 0.5, unit: "s" },
  },
  tail: () => 0.005,
  async create(ctx, p) {
    const n = await workletNode(ctx, "m-ear-safety", { ...envelope, limiterDsp, lufsMeter, earSafetyDsp }, PROC,
      { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
    let last: { reduction: number; momentary: number; gain: number } = { reduction: 0, momentary: -Infinity, gain: 0 };
    let cur = p;
    n.port.onmessage = (e: MessageEvent<typeof last>) => { last = e.data; };
    return {
      input: n, output: n,
      set: (q) => { cur = q; n.port.postMessage(q); },
      reduction: () => last.reduction,
      read: () => ({ ...last, ...earSafetyLevels(cur) }),
      dispose: () => { n.port.onmessage = null; n.disconnect(); },
    };
  },
});
