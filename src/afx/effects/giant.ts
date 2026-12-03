// Giant: a deeper voice from a bigger body (pitch and formants down), in an AudioWorklet around `voiceDsp`.
import { defineAudioEffect } from "../effect.ts";
import { blockEffect, voiceDsp, voiceKit } from "./voice-kit.ts";

export const giant = defineAudioEffect({
  type: "giant",
  label: "Giant",
  group: "voice",
  desc: "Huge, deep and booming.",
  defaults: { pitch: -7, formant: -5 },
  params: {
    pitch: { min: -12, max: 0, step: 0.5, unit: "st" },
    formant: { min: -12, max: 12, step: 0.5, unit: "st", centered: true },
  },
  identity: (p) => !p.pitch && !p.formant,
  tail: () => 0.08,
  create: (ctx, p) => blockEffect(ctx, "giant", { voiceDsp }, voiceKit, p),
});
