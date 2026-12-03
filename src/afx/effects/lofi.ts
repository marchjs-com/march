// Lo-fi: the worn sampler / old tape sound. Wow (a slowly swinging delay), then fewer bits and a lower sample rate
// (bitcrusher's `crush`) with a little hiss in an AudioWorklet (`lofiDsp`), then a narrowed band.
import { defineAudioEffect, glide } from "../effect.ts";
import { release } from "../lfo.ts";
import { crush } from "./bitcrusher.ts";
import { biquad, series, wobble } from "./tone-kit.ts";
import { blockEffect } from "./voice-kit.ts";

export interface LofiParams { bits: number; downsample: number; bandwidth: number; wow: number; noise: number }

/** One block: crush every channel, add seeded hiss (state: start with {}). */
export function lofiDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: LofiParams, st: { c?: Float32Array[]; z?: Float32Array; s?: number }, sr: number, h: { crush: typeof crush }): void {
  const cs = (st.c ??= []);
  if (!st.z || st.z.length !== n) st.z = new Float32Array(n);
  const amp = p.noise > 0 ? Math.pow(10, (-66 + 36 * Math.min(1, p.noise)) / 20) : 0, hold = Math.max(1, Math.round(p.downsample));
  let s = st.s ?? 1234567;
  for (let c = 0; c < outs.length; c++) {
    const y = outs[c]!;
    h.crush(ins[c] ?? ins[0] ?? st.z, y, p.bits, hold, (cs[c] ??= new Float32Array(2)));
    if (amp > 0) for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; y[i] = y[i]! + amp * (s / 2147483648); }
  }
  st.s = s;
}

export const lofi = defineAudioEffect<LofiParams>({
  type: "lofi",
  label: "Lo-fi",
  group: "character",
  desc: "Crunchy bits, a narrow band, a wobble and a little hiss.",
  defaults: { bits: 10, downsample: 3, bandwidth: 6000, wow: 0.3, noise: 0.25 },
  params: {
    bits: { min: 3, max: 16, step: 1, unit: "bit" },
    downsample: { min: 1, max: 16, step: 1, unit: "×" },
    bandwidth: { min: 1000, max: 16000, step: 10, unit: "Hz", log: true },
    wow: { min: 0, max: 1, step: 0.01 },
    noise: { min: 0, max: 1, step: 0.01 },
  },
  async create(ctx, p) {
    const input = ctx.createGain(), wob = wobble(ctx, 0.4, 6), hp = biquad(ctx, "highpass", 90), lp = biquad(ctx, "lowpass", p.bandwidth), out = ctx.createGain();
    const w = await blockEffect(ctx, "lofi", { lofiDsp }, { crush }, p);
    series(input, wob.node, w.input, hp, lp, out);
    const set = (q: typeof p, r = 0): void => {
      w.set(q, r);
      wob.set(q.wow * 35, q.wow * 6, r);
      glide(lp.frequency, q.bandwidth, ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => { w.dispose(); wob.dispose(); release(input, hp, lp, out); } };
  },
});
