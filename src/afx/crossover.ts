// Linkwitz-Riley band split from the browser's own BiquadFilters, for the multiband effects (multiband compressor,
// stereo image). Each crossover is two Butterworth low-passes / two high-passes (LR4, 24 dB/oct, the two sides in
// phase); a band below a later crossover goes through that crossover's all-pass (LR4 low + high = the 2nd-order
// all-pass with the same poles), so all bands sum to a flat all-pass: nothing changes until a band is changed.
//   const x = lr4Bands(ctx, [200, 3000]); src.connect(x.input); x.bands.forEach((b) => b.connect(…));
import { glide } from "./effect.ts";
import { release } from "./lfo.ts";

/** A band split. @tr Bir bant bölücü. */
export interface Crossover {
  /** Sound goes in here (stereo). */
  input: GainNode;
  /** One output per band, low to high (crossovers + 1). */
  bands: GainNode[];
  /** Move the crossover frequencies (same count). */
  set(freqs: readonly number[], ramp?: number): void;
  dispose(): void;
}

// Web Audio reads the Q of low / high-pass in dB: Butterworth 1/√2 is −3.01 dB; the all-pass Q is linear
const BW_DB = 20 * Math.log10(Math.SQRT1_2);

/** Split into freqs.length + 1 bands at the given (ascending) frequencies. @tr Verilen frekanslarda bantlara böl. */
export function lr4Bands(ctx: BaseAudioContext, freqs: readonly number[]): Crossover {
  const input = ctx.createGain(), all: AudioNode[] = [input], bands: GainNode[] = [];
  input.channelCount = 2; input.channelCountMode = "explicit"; input.channelInterpretation = "speakers";
  const byFreq: BiquadFilterNode[][] = freqs.map(() => []);
  const bq = (type: BiquadFilterType, i: number): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = type === "allpass" ? Math.SQRT1_2 : BW_DB; f.frequency.value = freqs[i]!;
    byFreq[i]!.push(f); all.push(f);
    return f;
  };
  const chain = (from: AudioNode, nodes: AudioNode[]): AudioNode => { let p = from; for (const n of nodes) { p.connect(n); p = n; } return p; };
  let rest: AudioNode = input;
  for (let i = 0; i < freqs.length; i++) {
    const lo: AudioNode[] = [bq("lowpass", i), bq("lowpass", i)];
    for (let j = i + 1; j < freqs.length; j++) lo.push(bq("allpass", j));
    const out = ctx.createGain();
    chain(rest, lo).connect(out); bands.push(out); all.push(out);
    rest = chain(rest, [bq("highpass", i), bq("highpass", i)]);
  }
  const top = ctx.createGain();
  rest.connect(top); bands.push(top); all.push(top);
  return {
    input, bands,
    set(fs, r = 0) { byFreq.forEach((list, i) => { for (const f of list) glide(f.frequency, Math.max(10, fs[i] ?? freqs[i]!), ctx, r); }); },
    dispose: () => release(...all),
  };
}
