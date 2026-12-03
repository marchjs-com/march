// Noise gate: closes (down by `range`) when the level falls below the threshold; hysteresis keeps it from chattering,
// hold keeps it open through short gaps. An AudioWorklet around `gateDsp` and the shared envelope helpers.
import { defineAudioEffect } from "../effect.ts";
import { envelopeEffect, type Envelope } from "./envelope.ts";

export interface GateParams { threshold: number; range: number; attack: number; hold: number; release: number; hysteresis: number }
interface GateState { lv: Float32Array; g: Float32Array; e: Float64Array; open: number; hold: number; gain: number }

/** One block of gating; returns the deepest gain in dB (≤ 0). State lives in `st` (start with {}). */
export function gateDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: GateParams, st: Partial<GateState>, sr: number, h: Envelope): number {
  // the gain glides in dB: attack / release are time constants of the move between 0 dB and the range
  const floor = Math.min(0, p.range);
  if (!st.lv || st.lv.length < n) {
    st.lv = new Float32Array(n); st.g = new Float32Array(n);
    st.e ??= new Float64Array(1); st.open ??= 0; st.hold ??= 0; st.gain ??= floor;
  }
  const s = st as GateState, lv = s.lv, g = s.g;
  h.peakLevel(ins, lv, n);
  h.follow(lv, n, h.envCoef(0.0003, sr), h.envCoef(0.03, sr), s.e, 0);
  const open = Math.pow(10, p.threshold / 20), close = Math.pow(10, (p.threshold - Math.max(0, p.hysteresis)) / 20);
  const aC = h.envCoef(p.attack, sr), rC = h.envCoef(p.release, sr), holdN = Math.max(0, p.hold) * sr;
  let isOpen = s.open, hold = s.hold, gain = Math.max(floor, Math.min(0, s.gain)), min = 0; // worklet core: self-contained, no imports
  for (let i = 0; i < n; i++) {
    const x = lv[i]!;
    if (x >= open) { isOpen = 1; hold = holdN; }
    else if (isOpen) { if (x >= close) hold = holdN; else if (hold > 0) hold--; else isOpen = 0; }
    const t = isOpen ? 0 : floor;
    gain = t > gain ? t + aC * (gain - t) : t + rC * (gain - t);
    g[i] = Math.pow(10, gain / 20);
    if (gain < min) min = gain;
  }
  s.open = isOpen; s.hold = hold; s.gain = gain;
  h.applyGain(ins, outs, g, n);
  return min;
}

export const gate = defineAudioEffect<GateParams>({
  type: "gate",
  label: "Noise gate",
  group: "dynamics",
  desc: "Silences the sound between phrases, below a threshold.",
  defaults: { threshold: -50, range: -80, attack: 0.002, hold: 0.05, release: 0.15, hysteresis: 4 },
  params: {
    threshold: { min: -100, max: 0, step: 0.5, unit: "dB" },
    range: { min: -100, max: 0, step: 1, unit: "dB" },
    attack: { min: 0.0001, max: 0.1, step: 0.0001, unit: "s", log: true },
    hold: { min: 0, max: 1, step: 0.005, unit: "s" },
    release: { min: 0.005, max: 2, step: 0.005, unit: "s", log: true },
    hysteresis: { min: 0, max: 20, step: 0.5, unit: "dB" },
  },
  identity: (p) => p.range >= 0,
  create: (ctx, p) => envelopeEffect(ctx, "gate", { gateDsp }, p),
});
