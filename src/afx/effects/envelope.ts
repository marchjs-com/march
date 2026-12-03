// Envelope follower helpers shared by the dynamics worklets (limiter, gate, expander, de-esser). Each helper is a plain
// self-contained function: the worklets embed them through the helpers map (workletNode) and hand them to their DSP core
// as the `h` argument, so a core never names another function (minified names would not match) and node tests run the
// exact worklet code.
import type { EffectNode } from "../effect.ts";
import { workletNode } from "../worklet.ts";

/** One-pole smoothing coefficient for a time constant in seconds (0: instant). */
export function envCoef(time: number, sr: number): number {
  return time > 0 ? Math.exp(-1 / (time * sr)) : 0;
}

/** Linked peak level of a block: the largest |x| over the channels, per sample, into `level`. */
export function peakLevel(ins: readonly Float32Array[], level: Float32Array, n: number): void {
  level.fill(0, 0, n);
  for (let c = 0; c < ins.length; c++) {
    const x = ins[c]!;
    for (let i = 0; i < n; i++) { const a = Math.abs(x[i]!); if (a > level[i]!) level[i] = a; }
  }
}

/** Attack / release envelope follower over `level` in place (coefficients from envCoef; state in st[k]). */
export function follow(level: Float32Array, n: number, att: number, rel: number, st: Float64Array, k: number): void {
  let e = st[k]!;
  for (let i = 0; i < n; i++) {
    const x = level[i]!;
    e = x > e ? x + att * (e - x) : x + rel * (e - x);
    level[i] = e;
  }
  st[k] = e;
}

/** outs[c][i] = ins[c][i] × gain[i] (a mono input feeds every output channel). */
export function applyGain(ins: readonly Float32Array[], outs: Float32Array[], gain: Float32Array, n: number): void {
  for (let c = 0; c < outs.length; c++) {
    const x = ins[c] ?? ins[0], y = outs[c]!;
    if (!x) { y.fill(0); continue; }
    for (let i = 0; i < n; i++) y[i] = x[i]! * gain[i]!;
  }
}

/** The helpers by the names the worklets call them. */
export const envelope = { envCoef, peakLevel, follow, applyGain };
export type Envelope = typeof envelope;

/** A dynamics DSP core: processes one block, returns its gain reduction in dB (≤ 0). */
export type EnvelopeDsp<P> = (ins: readonly Float32Array[], outs: Float32Array[], n: number, p: P, st: never, sr: number, h: Envelope) => number;

/** Processor class calling one core with the envelope helpers; posts the deepest reduction about every 50 ms. */
export const envelopeProcessor = (core: string): string => `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.s = {}; this.h = { envCoef, peakLevel, follow, applyGain }; this.r = 0; this.k = 0;
    this.port.onmessage = (e) => { this.p = e.data; };
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!i || !i.length || !o || !o.length) return true;
    const n = o[0].length, r = ${core}(i, o, n, this.p, this.s, sampleRate, this.h);
    if (r < this.r) this.r = r;
    if ((this.k += n) >= sampleRate / 20) { this.port.postMessage(this.r); this.r = 0; this.k = 0; }
    return true;
  }
}`;

/** Build a worklet effect around one envelope core: set() posts the params, reduction() reads the latest report. */
export async function envelopeEffect<P extends object>(ctx: BaseAudioContext, type: string, core: Readonly<Record<string, EnvelopeDsp<P>>>, p: P): Promise<EffectNode<P>> {
  const name = Object.keys(core)[0]!;
  const n = await workletNode(ctx, `m-${type}`, { ...envelope, ...core }, envelopeProcessor(name),
    { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
  let red = 0;
  n.port.onmessage = (e: MessageEvent) => { if (typeof e.data === "number") red = e.data; };
  return {
    input: n, output: n,
    set: (q) => n.port.postMessage(q),
    reduction: () => red,
    dispose: () => { n.port.onmessage = null; n.disconnect(); },
  };
}
