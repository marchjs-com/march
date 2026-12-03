// Formant shift: moves the vowel colour (the resonances of the throat and mouth) without changing the pitch — a bigger
// or smaller person singing the same note. A cepstral envelope warp in an STFT (AudioWorklet, ~21 ms latency);
// `formantDsp` is the core node tests run.
import { defineAudioEffect } from "../effect.ts";
import { blockEffect, voiceKit, type FormantState, type VoiceKit } from "./voice-kit.ts";

export interface FormantParams { shift: number }

/** One block of formant shifting by `shift` semitones (state: start with {}). */
export function formantDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: FormantParams, st: { f?: FormantState[] }, sr: number, h: VoiceKit): void {
  const a = Math.pow(2, p.shift / 12), f = (st.f ??= []);
  for (let c = 0; c < outs.length; c++) h.formantWarp(ins[c] ?? ins[0], outs[c]!, n, a, (f[c] ??= {}), sr, h.fft);
}

export const formant = defineAudioEffect<FormantParams>({
  type: "formant",
  label: "Formant shift",
  group: "pitch",
  desc: "Changes the voice's size and colour, not its pitch.",
  defaults: { shift: 3 },
  params: { shift: { min: -12, max: 12, step: 0.1, unit: "st", centered: true } },
  identity: (p) => !p.shift,
  tail: () => 0.05,
  create: (ctx, p) => blockEffect(ctx, "formant", { formantDsp }, voiceKit, p),
});
