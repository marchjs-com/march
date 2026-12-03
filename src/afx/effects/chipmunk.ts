// Chipmunk: a higher voice with a smaller throat (pitch and formants up), in an AudioWorklet around `voiceDsp`.
import { defineAudioEffect } from "../effect.ts";
import { blockEffect, voiceDsp, voiceKit } from "./voice-kit.ts";

export const chipmunk = defineAudioEffect({
  type: "chipmunk",
  label: "Chipmunk",
  group: "voice",
  desc: "Tiny, squeaky and fast-sounding (the speed stays).",
  defaults: { pitch: 8, formant: 6 },
  params: {
    pitch: { min: 0, max: 12, step: 0.5, unit: "st" },
    formant: { min: -12, max: 12, step: 0.5, unit: "st", centered: true },
  },
  identity: (p) => !p.pitch && !p.formant,
  tail: () => 0.08,
  create: (ctx, p) => blockEffect(ctx, "chipmunk", { voiceDsp }, voiceKit, p),
});
