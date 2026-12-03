// Autoregressive (linear prediction) tools for the repair effects (declick, decrackle, declip) and a block runner that
// gives their cores a sample buffer with context on both sides. Every function is self-contained: the worklets embed
// them through the helpers map and pass them to the cores as the `h` argument (minified CDN builds rename module-level
// functions, so a core never calls another by name).
import type { EffectNode } from "./effect.ts";
import { workletNode } from "./worklet.ts";

/**
 * Fit an AR(p) model to x[from, to) (autocorrelation + Levinson–Durbin): x[n] ≈ Σ a[k]·x[n−k], k = 1…p (a[0] unused).
 * `r` and `tmp` are work arrays of length ≥ p + 1. Returns the prediction error power (0 for silence).
 * @tr x[from, to) için AR(p) modeli kur.
 */
export function arFit(x: Float32Array, from: number, to: number, p: number, a: Float64Array, r: Float64Array, tmp: Float64Array): number {
  for (let k = 0; k <= p; k++) {
    let s = 0;
    for (let i = from + k; i < to; i++) s += x[i]! * x[i - k]!;
    r[k] = s;
  }
  a.fill(0);
  if (!(r[0]! > 1e-20)) return 0;
  r[0] = r[0]! * (1 + 1e-9);
  let e = r[0]!;
  for (let i = 1; i <= p; i++) {
    let acc = r[i]!;
    for (let j = 1; j < i; j++) acc -= a[j]! * r[i - j]!;
    const k = acc / e;
    for (let j = 1; j < i; j++) tmp[j] = a[j]!;
    a[i] = k;
    for (let j = 1; j < i; j++) a[j] = tmp[j]! - k * tmp[i - j]!;
    e *= 1 - k * k;
    if (!(e > 0)) break;
  }
  return e;
}

/**
 * Replace x[s, e) by AR prediction: forward from the p samples before, backward from the p samples after (the model
 * of a stationary signal is the same both ways), crossfaded linearly. Needs s ≥ p and e + p ≤ x.length; `f` and `b`
 * are work arrays of length ≥ e − s.
 * @tr x[s, e) aralığını AR tahminiyle doldur.
 */
export function arInterp(x: Float32Array, s: number, e: number, p: number, a: Float64Array, f: Float64Array, b: Float64Array): void {
  const m = e - s;
  for (let i = 0; i < m; i++) {
    let v = 0;
    for (let k = 1; k <= p; k++) v += a[k]! * (i - k >= 0 ? f[i - k]! : x[s + i - k]!);
    f[i] = v;
  }
  for (let i = m - 1; i >= 0; i--) {
    let v = 0;
    for (let k = 1; k <= p; k++) v += a[k]! * (i + k < m ? b[i + k]! : x[s + i + k]!);
    b[i] = v;
  }
  for (let i = 0; i < m; i++) { const w = (i + 1) / (m + 1); x[s + i] = (1 - w) * f[i]! + w * b[i]!; }
}

interface BlockState { B: number; C: number; pos: number; buf: Float32Array[]; oq: Float32Array[] }

/**
 * Run one block through a block repair: per channel a buffer of three blocks of B samples [before | this | after];
 * when the newest is full, `fn(buf, c)` repairs the middle one (it may read and change all three), which then comes
 * out. Latency: 2·B samples.
 * @tr Bir bloğu, iki yanında bağlamı olan bir onarım işlevinden geçir.
 */
export function blockRun(ins: readonly Float32Array[], outs: Float32Array[], n: number, st: Partial<BlockState>, B: number, fn: (buf: Float32Array, c: number) => void): void {
  const C = outs.length;
  if (st.B !== B || st.C !== C) {
    st.B = B; st.C = C; st.pos = 0; st.buf = []; st.oq = [];
    for (let c = 0; c < C; c++) { st.buf.push(new Float32Array(3 * B)); st.oq.push(new Float32Array(B)); }
  }
  const s = st as BlockState;
  let pos = s.pos;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < C; c++) {
      const x = ins[c] ?? ins[0];
      s.buf[c]![2 * B + pos] = x ? x[i]! : 0;
      outs[c]![i] = s.oq[c]![pos]!;
    }
    if (++pos < B) continue;
    pos = 0;
    for (let c = 0; c < C; c++) {
      const buf = s.buf[c]!;
      fn(buf, c);
      s.oq[c]!.set(buf.subarray(B, 2 * B));
      buf.copyWithin(0, B);
    }
  }
  s.pos = pos;
}

/** The AR helpers by the names the repair worklets call them. */
export const arTools = { arFit, arInterp };
export type ArTools = typeof arTools;

/** A repair core: repairs the middle block of `buf` (3·B samples) in place; returns how many samples it changed. */
export type BlockDsp<P> = (buf: Float32Array, B: number, p: P, st: never, sr: number, h: ArTools) => number;

/** Block length of the repair worklets (latency 2·B). */
export const REPAIR_BLOCK = 512;

const blockProcessor = (core: string): string => `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.s = {}; this.w = []; this.h = { arFit, arInterp }; this.r = 0; this.k = 0;
    this.port.onmessage = (e) => { this.p = e.data; };
    this.fn = (buf, c) => { this.r += ${core}(buf, ${REPAIR_BLOCK}, this.p, this.w[c] || (this.w[c] = {}), sampleRate, this.h); };
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!i || !i.length || !o || !o.length) return true;
    blockRun(i, o, o[0].length, this.s, ${REPAIR_BLOCK}, this.fn);
    if ((this.k += o[0].length) >= sampleRate / 10) { this.port.postMessage(this.r); this.r = 0; this.k = 0; }
    return true;
  }
}`;

/** Build a worklet effect around one repair core; read() → { repaired } (samples changed in the last 100 ms). */
export async function blockEffect<P extends object>(ctx: BaseAudioContext, type: string, core: Readonly<Record<string, BlockDsp<P>>>, p: P): Promise<EffectNode<P>> {
  const name = Object.keys(core)[0]!;
  const n = await workletNode(ctx, `m-${type}`, { ...arTools, blockRun, ...core }, blockProcessor(name),
    { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
  let repaired = 0;
  n.port.onmessage = (e: MessageEvent) => { if (typeof e.data === "number") repaired = e.data; };
  return {
    input: n, output: n,
    set: (q) => n.port.postMessage(q),
    read: () => ({ repaired }),
    dispose: () => { n.port.onmessage = null; n.disconnect(); },
  };
}
