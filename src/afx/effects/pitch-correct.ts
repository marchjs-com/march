// Pitch correct: a simple auto-tune. YIN finds the sung pitch about every 20 ms, it is snapped to the nearest note of a
// key and scale, and the granular shifter glides there over `speed` ms (0: the hard, robotic snap). `read()` gives the
// detected pitch and the target note. `pitchCorrectDsp` is the core node tests run.
import { defineAudioEffect } from "../effect.ts";
import { blockEffect, voiceKit, type GrainState, type VoiceKit } from "./voice-kit.ts";

export const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
export type Key = (typeof KEYS)[number];
export type Scale = "major" | "minor" | "chromatic";
export interface PitchCorrectParams { key: Key; scale: Scale; speed: number; mix: number }
interface PcState { sr: number; W: number; hist: Float32Array; d: Float64Array; cnt: number; r: number; g: GrainState[]; read: { hz: number; note: string } }

/** One block of pitch correction (state: start with {}). */
export function pitchCorrectDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: PitchCorrectParams, st: Partial<PcState>, sr: number, h: VoiceKit): void {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  if (st.sr !== sr) {
    const W = Math.round(sr * 0.016), D = Math.ceil(sr / 80) + 2;
    st.sr = sr; st.W = W; st.hist = new Float32Array(W + D + 2); st.d = new Float64Array(D + 2); st.cnt = 0; st.r = 1; st.g = [];
    st.read = { hz: 0, note: "" };
  }
  const s = st as PcState, hist = s.hist, L = hist.length, C = outs.length;
  // mono history for the detector
  const m = Math.min(n, L);
  hist.copyWithin(0, m);
  for (let i = 0; i < m; i++) {
    let v = 0, k = 0;
    for (let c = 0; c < Math.max(1, ins.length); c++) { const x = ins[c]; if (x) { v += x[n - m + i]!; k++; } }
    hist[L - m + i] = k ? v / k : 0;
  }
  s.cnt += n;
  if (s.cnt >= sr * 0.02) {
    s.cnt = 0;
    const f0 = h.yin(hist, 0, s.W, sr, 80, 1000, 0.15, s.d);
    let target = 1;
    if (f0 > 0) {
      const scale = p.scale === "major" ? [0, 2, 4, 5, 7, 9, 11] : p.scale === "minor" ? [0, 2, 3, 5, 7, 8, 10] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      const key = Math.max(0, names.indexOf(p.key)), midi = 69 + 12 * Math.log2(f0 / 440);
      let best = Math.round(midi), dist = 99;
      for (let q = Math.floor(midi) - 6; q <= Math.ceil(midi) + 6; q++) {
        if (scale.indexOf((((q - key) % 12) + 12) % 12) >= 0 && Math.abs(q - midi) < dist) { dist = Math.abs(q - midi); best = q; }
      }
      target = Math.pow(2, (best - midi) / 12);
      s.read = { hz: f0, note: names[((best % 12) + 12) % 12]! + String(Math.floor(best / 12) - 1) };
    } else s.read = { hz: 0, note: "" };
    s.r = p.speed > 0 ? target + Math.exp(-(sr * 0.02) / (sr * p.speed / 1000)) * (s.r - target) : target;
  }
  const mix = Math.max(0, Math.min(1, p.mix)), win = Math.round(sr * 0.05); // worklet core: self-contained, no imports
  for (let c = 0; c < C; c++) {
    const x = ins[c] ?? ins[0], y = outs[c]!;
    h.grainShift(x, y, n, s.r, win, (s.g[c] ??= {}));
    if (mix < 1) for (let i = 0; i < n; i++) y[i] = y[i]! * mix + (x ? x[i]! : 0) * (1 - mix);
  }
}

export const pitchCorrect = defineAudioEffect<PitchCorrectParams>({
  type: "pitch-correct",
  label: "Pitch correct",
  group: "pitch",
  desc: "Pulls the voice onto the notes of a key: gentle tuning to the hard robotic snap.",
  defaults: { key: "C", scale: "major", speed: 40, mix: 1 },
  params: {
    key: { kind: "choice", options: KEYS },
    scale: { kind: "choice", options: ["major", "minor", "chromatic"], labels: ["Major", "Minor", "Chromatic"] },
    speed: { min: 0, max: 400, step: 1, unit: "ms", label: "Retune speed" },
    mix: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => p.mix <= 0,
  tail: () => 0.06,
  create: (ctx, p) => blockEffect(ctx, "pitch-correct", { pitchCorrectDsp }, voiceKit, p),
});
