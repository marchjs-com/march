// Robot voice: ring modulation (the voice times a sine: metallic, pitchless) into a comb tuned to the same frequency
// (a buzzing resonance that gives the robot its own monotone pitch). Native nodes only.
import { defineAudioEffect, glide } from "../effect.ts";
import { channels, release } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

export const robot = defineAudioEffect({
  type: "robot",
  label: "Robot",
  group: "voice",
  desc: "Metallic, monotone machine voice.",
  defaults: { pitch: 90, metal: 0.55 },
  params: {
    pitch: { min: 30, max: 400, step: 1, unit: "Hz", log: true },
    metal: { min: 0, max: 0.9, step: 0.01 },
  },
  create(ctx, p) {
    const input = channels(ctx, 1), ring = ctx.createGain(), osc = ctx.createOscillator(), comb = ctx.createDelay(0.1), fb = ctx.createGain(), out = ctx.createGain();
    ring.gain.value = 0;
    osc.connect(ring.gain); osc.start();
    input.connect(ring); ring.connect(out); ring.connect(comb); comb.connect(fb); fb.connect(comb); comb.connect(out);
    out.gain.value = 0.8;
    const set = (q: typeof p, r = 0): void => {
      glide(osc.frequency, q.pitch, ctx, r);
      glide(comb.delayTime, 1 / Math.max(10, q.pitch), ctx, r);
      glide(fb.gain, clamp(q.metal, 0, 0.9), ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => release(osc, input, ring, comb, fb, out) };
  },
});
