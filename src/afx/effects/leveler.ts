// Leveler: evens out a quiet and a loud speaker (or a voice that moves away from the microphone). A fast-ish RMS
// detector (window = speed / 2) and a gain riding toward `target` dBFS RMS over `speed` seconds, within ±`range` dB.
// Below the `gate` the gain never rises on noise or room tone: it holds through pauses between words, and after 0.5 s
// of quiet a boost returns to 0 dB (a long pause is not lifted). An AudioWorklet around `levelerDsp` and the
// shared envelope helpers; reduction() shows the cuts.
import { defineAudioEffect } from "../effect.ts";
import { envelopeEffect, type Envelope } from "./envelope.ts";

export interface LevelerParams { target: number; range: number; speed: number; gate: number }
interface LevelerState { ms: number; g: number; w: number; q: number; gl: Float32Array }

/** One block of leveling; returns the lowest gain in dB of the block. State in `st` (start with {}). */
export function levelerDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: LevelerParams, st: Partial<LevelerState>, sr: number, h: Envelope): number {
  if (!st.gl || st.gl.length < n) { st.gl = new Float32Array(n); st.ms ??= 0; st.g ??= 0; st.w ??= 0; st.q ??= 0; }
  const s = st as LevelerState, gl = s.gl, C = Math.max(1, ins.length);
  const speed = Math.max(0.02, p.speed), aD = h.envCoef(speed / 2, sr), aG = h.envCoef(speed, sr);
  const range = Math.max(0, p.range), gate = Math.pow(10, p.gate / 10), hold = 0.5 * sr;
  let ms = s.ms, g = s.g, want = s.w, q = s.q, min = Infinity;
  for (let i = 0; i < n; i++) {
    let x2 = 0;
    for (let c = 0; c < C; c++) { const x = ins[c]; if (x) x2 += x[i]! * x[i]!; }
    x2 /= C;
    ms = x2 + aD * (ms - x2);
    // above the gate: ride toward the target; below: hold (pauses between words), after 0.5 s let a boost go
    if (ms > gate) { q = 0; want = Math.max(-range, Math.min(range, p.target - 10 * Math.log10(ms))); }
    else if (++q > hold && want > 0) want = 0;
    g = want + aG * (g - want);
    gl[i] = Math.pow(10, g / 20);
    if (g < min) min = g;
  }
  s.ms = ms; s.g = g; s.w = want; s.q = q;
  h.applyGain(ins, outs, gl, n);
  return min;
}

export const leveler = defineAudioEffect<LevelerParams>({
  type: "leveler",
  label: "Speaker leveler",
  group: "speech",
  desc: "Evens out quiet and loud speakers, without raising the noise between them.",
  defaults: { target: -20, range: 12, speed: 0.4, gate: -50 },
  params: {
    target: { min: -40, max: -6, step: 0.5, unit: "dBFS" },
    range: { min: 0, max: 24, step: 0.5, unit: "dB", label: "Most change" },
    speed: { min: 0.05, max: 3, step: 0.01, unit: "s", log: true },
    gate: { min: -80, max: -20, step: 1, unit: "dBFS", label: "Hold below" },
  },
  identity: (p) => p.range <= 0,
  create: (ctx, p) => envelopeEffect(ctx, "leveler", { levelerDsp }, p),
});
