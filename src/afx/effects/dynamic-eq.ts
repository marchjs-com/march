// Dynamic EQ: up to 4 bands whose gain follows the band's own level. Each band listens to the input through a detector
// (band-pass for a peak, low / high-pass for a shelf); above the threshold every dB over moves the band's gain by
// (1/ratio − 1) dB (ratio > 1 cuts what gets loud, ratio < 1 lifts it), at most `range` dB, on top of its static gain.
// An AudioWorklet: `dynEqDsp` with the EQ's biquadCoefs and the shared envelope helpers.
import { defineAudioEffect } from "../effect.ts";
import { workletNode } from "../worklet.ts";
import { envelope, type Envelope } from "./envelope.ts";
import { biquadCoefs } from "./eq.ts";

/** One dynamic band. @tr Bir dinamik bant. */
export interface DynBand {
  type: "peaking" | "lowshelf" | "highshelf"; freq: number; q: number; gain: number;
  threshold: number; ratio: number; range: number; attack: number; release: number; on?: boolean | undefined;
}
export interface DynEqParams { bands: DynBand[]; output: number }
interface BandState { d: Float64Array; f: Float64Array; e: Float64Array; lv: Float32Array; dc: Float64Array; fc: Float64Array; g: number }
interface DynEqState { k: BandState[] }

/** One block; returns the most negative dynamic band change in dB; st.k[b].g holds each band's change. */
export function dynEqDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: DynEqParams, st: Partial<DynEqState>, sr: number,
  coefs: (type: string, freq: number, gain: number, q: number, sr: number, out: Float64Array) => Float64Array, h: Envelope): number {
  const C = outs.length, B = Math.min(4, p.bands.length);
  st.k ??= [];
  for (let c = 0; c < C; c++) {
    const x = ins[c] ?? ins[0], y = outs[c]!;
    if (x) y.set(x.subarray(0, n)); else y.fill(0);
  }
  let red = 0;
  for (let b = 0; b < B; b++) {
    const bd = p.bands[b]!;
    let k = st.k[b];
    if (!k || k.d.length < C * 2 || k.lv.length < n) {
      k = { d: new Float64Array(Math.max(2, C) * 2), f: new Float64Array(Math.max(2, C) * 2), e: new Float64Array(1), lv: new Float32Array(n), dc: new Float64Array(5), fc: new Float64Array(5), g: 0 };
      st.k[b] = k;
    }
    if (bd.on === false) { k.g = 0; continue; }
    // detector on the input
    const lv = k.lv, z = k.d;
    coefs(bd.type === "lowshelf" ? "lowpass" : bd.type === "highshelf" ? "highpass" : "bandpass", bd.freq, 0, bd.type === "peaking" ? bd.q : 0.7071, sr, k.dc);
    let b0 = k.dc[0]!, b1 = k.dc[1]!, b2 = k.dc[2]!, a1 = k.dc[3]!, a2 = k.dc[4]!;
    lv.fill(0, 0, n);
    for (let c = 0; c < C; c++) {
      const x = ins[c] ?? ins[0];
      let z1 = z[c * 2]!, z2 = z[c * 2 + 1]!;
      for (let i = 0; i < n; i++) {
        const v = x ? x[i]! : 0, y = b0 * v + z1;
        z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y;
        const a = Math.abs(y); if (a > lv[i]!) lv[i] = a;
      }
      z[c * 2] = z1; z[c * 2 + 1] = z2;
    }
    h.follow(lv, n, h.envCoef(bd.attack, sr), h.envCoef(bd.release, sr), k.e, 0);
    // the band itself, coefficients every 16 samples
    const range = Math.max(0, bd.range), slope = 1 / Math.max(0.05, bd.ratio) - 1, f = k.f;
    for (let s0 = 0; s0 < n; s0 += 16) {
      const s1 = Math.min(n, s0 + 16), over = Math.max(0, 20 * Math.log10(Math.max(1e-9, lv[s1 - 1]!)) - bd.threshold);
      const dyn = Math.max(-range, Math.min(range, over * slope)); // worklet core: self-contained, no imports
      k.g = dyn; if (dyn < red) red = dyn;
      coefs(bd.type, bd.freq, bd.gain + dyn, bd.q, sr, k.fc);
      b0 = k.fc[0]!; b1 = k.fc[1]!; b2 = k.fc[2]!; a1 = k.fc[3]!; a2 = k.fc[4]!;
      for (let c = 0; c < C; c++) {
        const y = outs[c]!;
        let z1 = f[c * 2]!, z2 = f[c * 2 + 1]!;
        for (let i = s0; i < s1; i++) {
          const v = y[i]!, o = b0 * v + z1;
          z1 = b1 * v - a1 * o + z2; z2 = b2 * v - a2 * o;
          y[i] = o;
        }
        f[c * 2] = z1; f[c * 2 + 1] = z2;
      }
    }
  }
  if (p.output) {
    const g = Math.pow(10, p.output / 20);
    for (let c = 0; c < C; c++) { const y = outs[c]!; for (let i = 0; i < n; i++) y[i] = y[i]! * g; }
  }
  return red;
}

const PROC = `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.s = {}; this.h = { envCoef, peakLevel, follow, applyGain }; this.r = 0; this.k = 0;
    this.port.onmessage = (e) => { this.p = e.data; };
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!i || !i.length || !o || !o.length) return true;
    const n = o[0].length, r = dynEqDsp(i, o, n, this.p, this.s, sampleRate, biquadCoefs, this.h);
    if (r < this.r) this.r = r;
    if ((this.k += n) >= sampleRate / 20) { this.port.postMessage({ r: this.r, g: this.s.k.slice(0, this.p.bands.length).map((b) => b.g) }); this.r = 0; this.k = 0; }
    return true;
  }
}`;

const dynBand = (type: DynBand["type"], freq: number, q: number, threshold: number, ratio: number): DynBand =>
  ({ type, freq, q, gain: 0, threshold, ratio, range: 6, attack: 0.01, release: 0.15 });

export const dynamicEq = defineAudioEffect<DynEqParams>({
  type: "dynamic-eq",
  label: "Dynamic EQ",
  group: "eq",
  desc: "EQ bands that move only when their part of the sound gets loud.",
  defaults: { bands: [dynBand("peaking", 250, 1.2, -30, 3), dynBand("peaking", 3500, 2, -28, 2.5)], output: 0 },
  params: {
    bands: { kind: "data", label: "Bands" },
    output: { min: -24, max: 24, step: 0.1, unit: "dB", centered: true },
  },
  identity: (p) => !p.output && p.bands.every((b) => b.on === false || (!b.gain && (b.ratio === 1 || b.range <= 0))),
  async create(ctx, p) {
    const n = await workletNode(ctx, "m-dynamic-eq", { ...envelope, biquadCoefs, dynEqDsp }, PROC,
      { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
    let red = 0, gains: number[] = [];
    n.port.onmessage = (e: MessageEvent<{ r: number; g: number[] }>) => { red = e.data.r; gains = e.data.g; };
    return {
      input: n, output: n,
      set: (q) => n.port.postMessage(q),
      reduction: () => red,
      read: () => ({ bands: gains }),
      dispose: () => { n.port.onmessage = null; n.disconnect(); },
    };
  },
});
