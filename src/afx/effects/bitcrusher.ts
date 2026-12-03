// Bitcrusher: fewer bits and a lower sample rate (sample and hold) in an AudioWorklet; `crush` is the DSP core, the
// same function node tests run.
import { defineAudioEffect } from "../effect.ts";
import { workletNode } from "../worklet.ts";

/** One block: quantize to `bits` and hold every `hold`-th sample (state: [held, counter] per channel). */
export function crush(input: Float32Array, output: Float32Array, bits: number, hold: number, state: Float32Array): void {
  const q = Math.pow(2, Math.max(1, bits) - 1);
  let held = state[0]!, n = state[1]!;
  for (let i = 0; i < input.length; i++) {
    if (n <= 0) { held = Math.round(input[i]! * q) / q; n = hold; }
    n--;
    output[i] = held;
  }
  state[0] = held; state[1] = n;
}

const PROC = `class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: "bits", defaultValue: 8, minValue: 1, maxValue: 16 }, { name: "hold", defaultValue: 4, minValue: 1, maxValue: 64 }]; }
  constructor() { super(); this.s = [new Float32Array(2), new Float32Array(2)]; }
  process(ins, outs, p) {
    const i = ins[0], o = outs[0];
    if (!i || !i.length) return true;
    for (let c = 0; c < o.length; c++) crush(i[c] || i[0], o[c], p.bits[0], Math.round(p.hold[0]), this.s[c] || (this.s[c] = new Float32Array(2)));
    return true;
  }
}`;

export const bitcrusher = defineAudioEffect({
  type: "bitcrusher",
  label: "Bitcrusher",
  group: "character",
  desc: "Lo-fi: fewer bits, lower sample rate.",
  defaults: { bits: 8, downsample: 4 },
  params: { bits: { min: 1, max: 16, step: 1, unit: "bit" }, downsample: { min: 1, max: 64, step: 1, unit: "×" } },
  identity: (p) => p.bits >= 16 && p.downsample <= 1,
  async create(ctx, p) {
    const n = await workletNode(ctx, "m-bitcrusher", { crush }, PROC, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    const set = (q: typeof p): void => { n.parameters.get("bits")!.value = q.bits; n.parameters.get("hold")!.value = q.downsample; };
    set(p);
    return { input: n, output: n, set, dispose: () => n.disconnect() };
  },
});
