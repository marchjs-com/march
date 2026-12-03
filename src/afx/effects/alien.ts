// Alien voice: a deep pitch wobble (vibrato delay), part of the voice ring-modulated, then a resonant flanger sweep.
// Native nodes and the shared modulated delays (lfo.ts).
import { defineAudioEffect, glide } from "../effect.ts";
import { release, stereoMod } from "../lfo.ts";

const swing = (cents: number, hz: number): number => (Math.pow(2, cents / 1200) - 1) / (2 * Math.PI * hz);

export const alien = defineAudioEffect({
  type: "alien",
  label: "Alien",
  group: "voice",
  desc: "Warbling, metallic, from somewhere else.",
  defaults: { wobble: 60, ring: 0.4, ringFreq: 220, flange: 0.5 },
  params: {
    wobble: { min: 0, max: 200, step: 1, unit: "cents" },
    ring: { min: 0, max: 1, step: 0.01, label: "Ring mod" },
    ringFreq: { min: 30, max: 1000, step: 1, unit: "Hz", log: true, label: "Ring frequency" },
    flange: { min: 0, max: 1, step: 0.01 },
  },
  create(ctx, p) {
    const vib = stereoMod(ctx, 0.1, "sine", 40), fl = stereoMod(ctx, 0.02, "triangle", 90);
    const dry = ctx.createGain(), ring = ctx.createGain(), mix = ctx.createGain(), osc = ctx.createOscillator(), depth = ctx.createGain();
    ring.gain.value = 0; osc.connect(depth); depth.connect(ring.gain); osc.start();
    vib.output.connect(dry); vib.output.connect(ring); dry.connect(mix); ring.connect(mix); mix.connect(fl.input);
    const set = (q: typeof p, r = 0): void => {
      const a = Math.min(0.045, swing(q.wobble, 5.5));
      vib.sweep(a + 0.002, a, 5.5, r); vib.blend(null, r);
      glide(dry.gain, 1 - q.ring, ctx, r); glide(depth.gain, q.ring, ctx, r); glide(osc.frequency, q.ringFreq, ctx, r);
      fl.sweep(0.003, 0.0025, 0.3, r); fl.feedback(0.75 * q.flange, r); fl.blend(q.flange, r);
    };
    set(p);
    return { input: vib.input, output: fl.output, set, dispose: () => { vib.dispose(); fl.dispose(); release(osc, dry, ring, mix, depth); } };
  },
});
