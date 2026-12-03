// Auto gain: a slow speech leveler. It measures the short-term loudness (3 s, BS.1770, the shared `lufsMeter`) and
// glides the gain toward `target` LUFS over `speed` seconds, boosting by at most `maxBoost` and cutting by at most
// `maxCut`. Below the `gate` (pauses, room tone) the gain holds, so the noise between sentences is never pumped up.
// Slower and gentler than the leveler; put a limiter after it when it boosts.
import { defineAudioEffect } from "../effect.ts";
import { workletNode } from "../worklet.ts";
import { lufsMeter, type LufsMeter } from "./loudness.ts";

export interface AutoGainParams { target: number; maxBoost: number; maxCut: number; speed: number; gate: number }
interface AutoGainState { m: LufsMeter; g: number; want: number }

/** One block: measure, glide the gain toward the target, apply it. Returns the gain in dB. State: { m: lufsMeter(sr), g: 0, want: 0 }. */
export function autoGainDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: AutoGainParams, st: AutoGainState, sr: number): number {
  const l = ins[0];
  if (!l) { for (const y of outs) y.fill(0); return st.g; }
  st.m.push(l.subarray(0, n), ins[1]?.subarray(0, n));
  const M = st.m.momentary(), S = st.m.shortTerm(), src = S > -Infinity ? S : M;
  if (M > p.gate && src > -Infinity) st.want = Math.max(-Math.max(0, p.maxCut), Math.min(Math.max(0, p.maxBoost), p.target - src));
  const g0 = st.g, g1 = g0 + (st.want - g0) * (1 - Math.exp(-n / (Math.max(0.1, p.speed) * sr)));
  st.g = g1;
  const a = Math.pow(10, g0 / 20), d = (Math.pow(10, g1 / 20) - a) / n;
  for (let c = 0; c < outs.length; c++) {
    const x = ins[c] ?? l, y = outs[c]!;
    for (let i = 0; i < n; i++) y[i] = x[i]! * (a + d * (i + 1));
  }
  return g1;
}

const PROC = `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.s = { m: lufsMeter(sampleRate), g: 0, want: 0 }; this.k = 0;
    this.port.onmessage = (e) => { this.p = e.data; };
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!i || !i.length || !o || !o.length) return true;
    const g = autoGainDsp(i, o, o[0].length, this.p, this.s, sampleRate);
    if ((this.k += o[0].length) >= sampleRate / 10) { this.k = 0; this.port.postMessage({ gain: g, shortTerm: this.s.m.shortTerm(), momentary: this.s.m.momentary() }); }
    return true;
  }
}`;

export const autoGain = defineAudioEffect<AutoGainParams>({
  type: "auto-gain",
  label: "Auto gain",
  group: "speech",
  desc: "Slowly brings speech to a steady loudness, without raising the pauses.",
  defaults: { target: -18, maxBoost: 12, maxCut: 12, speed: 4, gate: -50 },
  params: {
    target: { min: -36, max: -10, step: 0.5, unit: "LUFS" },
    maxBoost: { min: 0, max: 24, step: 0.5, unit: "dB", label: "Most boost" },
    maxCut: { min: 0, max: 24, step: 0.5, unit: "dB", label: "Most cut" },
    speed: { min: 0.5, max: 20, step: 0.5, unit: "s", log: true },
    gate: { min: -80, max: -30, step: 1, unit: "LUFS", label: "Hold below" },
  },
  identity: (p) => p.maxBoost <= 0 && p.maxCut <= 0,
  async create(ctx, p) {
    const n = await workletNode(ctx, "m-auto-gain", { lufsMeter, autoGainDsp }, PROC,
      { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
    let last: Record<string, number> = { gain: 0, shortTerm: -Infinity, momentary: -Infinity };
    n.port.onmessage = (e: MessageEvent<Record<string, number>>) => { last = e.data; };
    return {
      input: n, output: n,
      set: (q) => n.port.postMessage(q),
      reduction: () => Math.min(0, last["gain"] ?? 0),
      read: () => ({ ...last }),
      dispose: () => { n.port.onmessage = null; n.disconnect(); },
    };
  },
});
