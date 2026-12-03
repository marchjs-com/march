// Pitch shift: higher or lower without changing the speed. A granular shifter in an AudioWorklet (two cross-faded read
// heads sweeping a delay line); `quality` picks the grain length: short grains follow fast notes, long grains are smoother
// on sustained sound. `pitchShiftDsp` is the core node tests run.
import { defineAudioEffect } from "../effect.ts";
import { blockEffect, voiceKit, type GrainState, type VoiceKit } from "./voice-kit.ts";

export type PitchQuality = "fast" | "balanced" | "smooth";
export interface PitchShiftParams { semitones: number; cents: number; quality: PitchQuality }

/** One block of pitch shifting (state: start with {}). */
export function pitchShiftDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: PitchShiftParams, st: { g?: GrainState[] }, sr: number, h: VoiceKit): void {
  const r = Math.pow(2, (p.semitones + p.cents / 100) / 12);
  const win = Math.round(sr * (p.quality === "fast" ? 0.025 : p.quality === "smooth" ? 0.09 : 0.05));
  const g = (st.g ??= []);
  for (let c = 0; c < outs.length; c++) h.grainShift(ins[c] ?? ins[0], outs[c]!, n, r, win, (g[c] ??= {}));
}

export const pitchShift = defineAudioEffect<PitchShiftParams>({
  type: "pitch-shift",
  label: "Pitch shift",
  group: "pitch",
  desc: "Higher or lower, same speed.",
  defaults: { semitones: 5, cents: 0, quality: "balanced" },
  params: {
    semitones: { min: -24, max: 24, step: 1, unit: "st", centered: true },
    cents: { min: -100, max: 100, step: 1, unit: "cents", centered: true, label: "Fine" },
    quality: { kind: "choice", options: ["fast", "balanced", "smooth"], labels: ["Fast", "Balanced", "Smooth"] },
  },
  identity: (p) => !p.semitones && !p.cents,
  tail: () => 0.1,
  create: (ctx, p) => blockEffect(ctx, "pitch-shift", { pitchShiftDsp }, voiceKit, p),
});
