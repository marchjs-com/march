// DJ filter: one knob. Left of centre a low-pass sweeps down (20 kHz → 60 Hz), right of centre a high-pass sweeps up
// (20 Hz → 8 kHz), the middle is open (a small dead zone). Two native biquads in series; cutoffs move on an exponential
// scale and glide, resonance fades in over the first tenth of the travel so the open centre never rings.
import { defineAudioEffect, glide } from "../effect.ts";
import { release } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

export interface DjFilterParams { position: number; resonance: number; glide: number }

const DEAD = 0.02;

/**
 * Cutoffs (Hz) and resonance (Q in dB, as Web Audio's low / high-pass read it) for a knob position −1…1. Pure.
 * @tr Bir düğme konumu için kesim frekansları ve rezonans.
 */
export function djFilterFreqs(position: number, resonance: number, sampleRate: number): { lp: number; hp: number; lpQ: number; hpQ: number } {
  const x = clamp(position, -1, 1), top = Math.min(20000, sampleRate * 0.45), u = (Math.abs(x) - DEAD) / (1 - DEAD);
  const engaged = clamp(u / 0.1, 0, 1), q = -3 + 18 * clamp(resonance, 0, 1) * engaged;
  return {
    lp: x < -DEAD ? top * Math.pow(60 / top, u) : top,
    hp: x > DEAD ? 20 * Math.pow(8000 / 20, u) : 10,
    lpQ: x < -DEAD ? q : -3,
    hpQ: x > DEAD ? q : -3,
  };
}

export const djFilter = defineAudioEffect<DjFilterParams>({
  type: "dj-filter",
  label: "DJ filter",
  group: "music",
  desc: "One knob: turn left for a low-pass sweep, right for a high-pass sweep.",
  defaults: { position: 0, resonance: 0.4, glide: 0.06 },
  params: {
    position: { min: -1, max: 1, step: 0.005, centered: true, label: "Filter" },
    resonance: { min: 0, max: 1, step: 0.01 },
    glide: { min: 0, max: 0.5, step: 0.005, unit: "s" },
  },
  identity: (p) => Math.abs(p.position) <= DEAD,
  create(ctx, p) {
    const lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter();
    lp.type = "lowpass"; hp.type = "highpass";
    lp.connect(hp);
    let first = true;
    const set = (q: DjFilterParams, r = 0): void => {
      const f = djFilterFreqs(q.position, q.resonance, ctx.sampleRate), t = first ? 0 : Math.max(r, q.glide);
      glide(lp.frequency, f.lp, ctx, t); glide(hp.frequency, f.hp, ctx, t);
      glide(lp.Q, f.lpQ, ctx, t); glide(hp.Q, f.hpQ, ctx, t);
      first = false;
    };
    set(p);
    return { input: lp, output: hp, set, dispose: () => release(lp, hp) };
  },
});
