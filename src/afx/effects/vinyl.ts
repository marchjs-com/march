// Vinyl: a record's surface (crackle, the odd pop, motor rumble) under a gently warped, slightly dulled signal. The noise
// is generated once per `seed` by `vinylNoise` (pure, deterministic) and looped; wow is the turntable's speed drift.
import { defineAudioEffect, glide } from "../effect.ts";
import { release } from "../lfo.ts";
import { biquad, bufferOf, loopSource, seeded, series, wobble } from "./tone-kit.ts";
import { clamp } from "../../core/util.ts";

/** The surface noise of a record, each part peak-normalised. @tr Bir plağın yüzey gürültüsü. */
export interface VinylNoise { crackle: Float32Array<ArrayBuffer>[]; pops: Float32Array<ArrayBuffer>[]; rumble: Float32Array<ArrayBuffer> }

/** Generate a record's surface noise, `seconds` long (the same seed gives the same noise). Pure. @tr Plak gürültüsü üret. */
export function vinylNoise(sampleRate: number, seconds: number, seed: number): VinylNoise {
  const sr = sampleRate, n = Math.max(1, Math.round(seconds * sr)), rnd = seeded(seed);
  const norm = (x: Float32Array): void => { let m = 1e-9; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]!)); for (let i = 0; i < x.length; i++) x[i] = x[i]! / m; };
  // crackle: dense tiny clicks (a few hundred a second), each a fast-decaying spike, over a faint hiss
  const crackle = [new Float32Array(n), new Float32Array(n)];
  const cd = Math.exp(-1 / (0.00012 * sr)), pc = 600 / sr;
  for (const x of crackle) {
    let e = 0, hp = 0;
    for (let i = 0; i < n; i++) {
      if (rnd() < pc) e += (rnd() < 0.5 ? -1 : 1) * (0.05 + 0.95 * rnd() ** 4);
      const v = e + (rnd() * 2 - 1) * 0.006;
      e *= cd;
      x[i] = v - hp; hp += 0.02 * (v - hp); // keep only the clicks' highs
    }
    norm(x);
  }
  // pops: a dust grain about every second, a short ringing thump on both sides
  const pops = [new Float32Array(n), new Float32Array(n)], len = Math.round(0.004 * sr);
  for (let t = Math.floor(rnd() * sr); t < n; t += Math.floor(sr * (0.4 + 1.4 * rnd()))) {
    const a = (0.4 + 0.6 * rnd()) * (rnd() < 0.5 ? -1 : 1), bal = 0.6 + 0.4 * rnd(), f = 900 + 1400 * rnd();
    for (let j = 0; j < len && t + j < n; j++) {
      const v = a * Math.exp(-j / (0.0007 * sr)) * Math.cos((2 * Math.PI * f * j) / sr);
      pops[0]![t + j] = pops[0]![t + j]! + v;
      pops[1]![t + j] = pops[1]![t + j]! + v * bal;
    }
  }
  for (const x of pops) norm(x);
  // rumble: noise low-passed twice at ~30 Hz, sub-sonic part removed
  const rumble = new Float32Array(n), a = 1 - Math.exp((-2 * Math.PI * 30) / sr), b = 1 - Math.exp((-2 * Math.PI * 8) / sr);
  let l1 = 0, l2 = 0, dc = 0;
  for (let i = 0; i < n; i++) { l1 += a * (rnd() * 2 - 1 - l1); l2 += a * (l1 - l2); dc += b * (l2 - dc); rumble[i] = l2 - dc; }
  norm(rumble);
  return { crackle, pops, rumble };
}

export const vinyl = defineAudioEffect({
  type: "vinyl",
  label: "Vinyl",
  group: "character",
  desc: "A well-loved record: crackle, pops, rumble and a gentle warp.",
  defaults: { crackle: 0.35, pops: 0.3, rumble: 0.2, wow: 0.25, age: 0.3, seed: 1 },
  params: {
    crackle: { min: 0, max: 1, step: 0.01 },
    pops: { min: 0, max: 1, step: 0.01 },
    rumble: { min: 0, max: 1, step: 0.01 },
    wow: { min: 0, max: 1, step: 0.01, label: "Warp" },
    age: { min: 0, max: 1, step: 0.01 },
    seed: { min: 1, max: 99, step: 1, label: "Variation" },
  },
  create(ctx, p) {
    const input = ctx.createGain(), wob = wobble(ctx, 0.55, 9), lp = biquad(ctx, "lowpass", 16000, -3.01), hp = biquad(ctx, "highpass", 25), out = ctx.createGain();
    series(input, wob.node, hp, lp, out);
    const gains = [ctx.createGain(), ctx.createGain(), ctx.createGain()] as const;
    for (const g of gains) { g.gain.value = 0; g.connect(out); }
    let srcs: AudioBufferSourceNode[] = [], seed = -1;
    const set = (q: typeof p, r = 0): void => {
      if (q.seed !== seed) {
        seed = q.seed;
        release(...srcs);
        const v = vinylNoise(ctx.sampleRate, 5, q.seed);
        srcs = [loopSource(ctx, bufferOf(ctx, v.crackle), gains[0]), loopSource(ctx, bufferOf(ctx, v.pops), gains[1]), loopSource(ctx, bufferOf(ctx, [v.rumble]), gains[2])];
      }
      glide(gains[0].gain, 0.25 * q.crackle * q.crackle, ctx, r);
      glide(gains[1].gain, 0.5 * q.pops * q.pops, ctx, r);
      glide(gains[2].gain, 0.12 * q.rumble, ctx, r);
      wob.set(q.wow * 25, q.wow * 4, r);
      glide(lp.frequency, 18000 * Math.pow(0.2, clamp(q.age, 0, 1)), ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => { wob.dispose(); release(...srcs, input, hp, lp, out, ...gains); } };
  },
});
