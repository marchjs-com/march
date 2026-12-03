// Reverse: live input played backwards in chunks. Two read heads, half a chunk apart, each play the last finished chunk
// in reverse under a sin² window (they sum to 1), so the sound swells into every phrase. `echo`: the reversed voice
// with optional repeats; `reverb`: a generated reverb first, then reversed — the ghostly swell before each word.
// `reverseDsp` is the worklet core; `reverseBuffer` reverses a whole file.
import { defineAudioEffect, glide } from "../effect.ts";
import { release } from "../lfo.ts";
import { impulseBuffer } from "./reverb.ts";
import { blockEffect } from "./voice-kit.ts";

export type ReverseMode = "echo" | "reverb";
export interface ReverseParams { mode: ReverseMode; length: number; feedback: number }

/** A sound backwards (new arrays). Pure. @tr Bir sesi tersten (yeni diziler). */
export function reverseBuffer(channels: readonly Float32Array[]): Float32Array<ArrayBuffer>[] {
  return channels.map((x) => { const y = new Float32Array(x.length); for (let i = 0, n = x.length; i < n; i++) y[i] = x[n - 1 - i]!; return y; });
}

/** One block of chunked reversal (state: start with {}). Delay: one to two chunks. */
export function reverseDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: ReverseParams, st: { b?: Float32Array[]; S?: number; w?: number; t?: number }, sr: number): void {
  const L = Math.max(64, Math.round(Math.min(2, Math.max(0.05, p.length)) * sr)), half = L >> 1;
  if (!st.S) { let S = 1; while (S < 4 * sr + 16) S <<= 1; st.S = S; st.b = []; st.w = 0; st.t = 0; }
  const S = st.S, msk = S - 1, bufs = st.b!, fb = Math.max(0, Math.min(0.9, p.feedback)); // worklet core: self-contained, no imports
  for (let c = 0; c < outs.length; c++) bufs[c] ??= new Float32Array(S);
  let w = st.w!, t = st.t! % L;
  for (let i = 0; i < n; i++) {
    const t2 = t + half >= L ? t + half - L : t + half;
    const ga = Math.sin((Math.PI * t) / L) ** 2, gb = Math.sin((Math.PI * t2) / L) ** 2, sum = ga + gb;
    const ia = (w - 2 * t - 1) & msk, ib = (w - 2 * t2 - 1) & msk;
    for (let c = 0; c < outs.length; c++) {
      const b = bufs[c]!, x = ins[c] ?? ins[0], v = (b[ia]! * ga + b[ib]! * gb) / sum;
      b[w] = (x ? x[i]! : 0) + fb * v;
      outs[c]![i] = v;
    }
    w = (w + 1) & msk;
    t = t + 1 === L ? 0 : t + 1;
  }
  st.w = w; st.t = t;
}

export const reverse = defineAudioEffect<ReverseParams>({
  type: "reverse",
  label: "Reverse",
  group: "voice",
  desc: "Backwards echoes and reverse-reverb swells, live.",
  defaults: { mode: "reverb", length: 0.6, feedback: 0.2 },
  params: {
    mode: { kind: "choice", options: ["echo", "reverb"], labels: ["Reverse echo", "Reverse reverb"] },
    length: { min: 0.1, max: 2, step: 0.01, unit: "s" },
    feedback: { min: 0, max: 0.9, step: 0.01, label: "Repeats" },
  },
  tail: (p) => p.length * (2 + 4 * p.feedback),
  async create(ctx, p) {
    const input = ctx.createGain(), direct = ctx.createGain(), conv = ctx.createConvolver(), verb = ctx.createGain();
    const w = await blockEffect(ctx, "reverse", { reverseDsp }, {}, p);
    input.connect(direct); direct.connect(w.input);
    input.connect(conv); conv.connect(verb); verb.connect(w.input);
    let len = -1;
    const set = (q: typeof p, r = 0): void => {
      w.set(q, r);
      const on = q.mode === "reverb";
      glide(direct.gain, on ? 0.35 : 1, ctx, r); glide(verb.gain, on ? 1 : 0, ctx, r);
      if (on && q.length !== len) { len = q.length; conv.buffer = impulseBuffer(ctx, { space: "hall", decay: Math.max(0.4, q.length * 1.2), size: 0.6, seed: 5 }); }
    };
    set(p);
    return { input, output: w.output, set, dispose: () => { w.dispose(); release(input, direct, conv, verb); } };
  },
});
