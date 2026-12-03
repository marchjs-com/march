// Short-time Fourier processing for the spectral audio effects (noise reduction, dereverb, breath control): frames of N
// samples (periodic Hann analysis and synthesis windows, 75 % overlap), a frame core that changes the spectra of every
// channel at once (linked: the stereo image stays put), overlap-add back. Latency: N samples (2048 at 48 kHz ≈ 43 ms).
// The runner and the cores are self-contained: the worklet embeds them through the helpers map and hands the FFT and
// the core to the runner as arguments (minified CDN builds rename module-level functions).
import type { EffectNode } from "./effect.ts";
import { workletNode } from "./worklet.ts";
import { fft, type FftArray } from "./fft.ts";

/** A spectral frame core: changes re / im (one array per channel, N bins each), returns a reading (dB, ≤ 0 for a cut). */
export type SpectralCore<P> = (re: Float64Array[], im: Float64Array[], C: number, N: number, p: P, st: never, fps: number) => number;

interface StftState { N: number; C: number; pos: number; win: Float64Array; ib: Float32Array[]; ob: Float64Array[]; oq: Float32Array[]; re: Float64Array[]; im: Float64Array[] }

/**
 * Run one block through an STFT: every N/4 samples a frame is analysed, handed to `frame(re, im, C, N)`, resynthesised
 * and overlap-added. Output = input delayed by N samples when `frame` changes nothing.
 * @tr Bir bloğu kısa zamanlı Fourier dönüşümünden geçir.
 */
export function stftRun(ins: readonly Float32Array[], outs: Float32Array[], n: number, st: Partial<StftState>, N: number,
  ft: (re: FftArray, im: FftArray, inverse?: boolean) => void, frame: (re: Float64Array[], im: Float64Array[], C: number, N: number) => void): void {
  const C = outs.length, H = N >> 2;
  if (st.N !== N || st.C !== C) {
    st.N = N; st.C = C; st.pos = 0; st.win = new Float64Array(N);
    for (let j = 0; j < N; j++) st.win[j] = 0.5 - 0.5 * Math.cos(2 * Math.PI * j / N);
    st.ib = []; st.ob = []; st.oq = []; st.re = []; st.im = [];
    for (let c = 0; c < C; c++) { st.ib.push(new Float32Array(N)); st.ob.push(new Float64Array(N)); st.oq.push(new Float32Array(H)); st.re.push(new Float64Array(N)); st.im.push(new Float64Array(N)); }
  }
  const s = st as StftState, win = s.win;
  let pos = s.pos;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < C; c++) {
      const x = ins[c] ?? ins[0];
      s.ib[c]![N - H + pos] = x ? x[i]! : 0;
      outs[c]![i] = s.oq[c]![pos]!;
    }
    if (++pos < H) continue;
    pos = 0;
    for (let c = 0; c < C; c++) {
      const ib = s.ib[c]!, re = s.re[c]!, im = s.im[c]!;
      for (let j = 0; j < N; j++) { re[j] = ib[j]! * win[j]!; im[j] = 0; }
      ft(re, im, false);
    }
    frame(s.re, s.im, C, N);
    for (let c = 0; c < C; c++) {
      const re = s.re[c]!, im = s.im[c]!, ob = s.ob[c]!, ib = s.ib[c]!;
      ft(re, im, true);
      // periodic Hann² at 75 % overlap sums to 1.5
      for (let j = 0; j < N; j++) ob[j] = ob[j]! + re[j]! * win[j]! / 1.5;
      s.oq[c]!.set(ob.subarray(0, H));
      ob.copyWithin(0, H); ob.fill(0, N - H);
      ib.copyWithin(0, H);
    }
  }
  s.pos = pos;
}

/** Frame length for a sample rate (about 43 ms). @tr Bir örnekleme hızı için çerçeve uzunluğu. */
export const stftSize = (sr: number): number => (sr > 64000 ? 4096 : sr < 32000 ? 1024 : 2048);

/** Processor class around one frame core; a message with `cmd` goes to the core's state (st.cmd), others are params. */
export const spectralProcessor = (core: string): string => `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.s = {}; this.f = {}; this.r = 0; this.k = 0; this.N = stftSize(sampleRate);
    this.port.onmessage = (e) => { const d = e.data; if (d && d.cmd) this.f.cmd = d; else this.p = d; };
    this.frame = (re, im, C, N) => { this.r = ${core}(re, im, C, N, this.p, this.f, sampleRate / (N / 4)); };
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!i || !i.length || !o || !o.length) return true;
    stftRun(i, o, o[0].length, this.s, this.N, fft, this.frame);
    if ((this.k += o[0].length) >= sampleRate / 10) { this.k = 0; this.port.postMessage({ r: this.r, info: this.f.info || null }); }
    return true;
  }
}`;

/** A spectral effect node: set() posts params, command() posts { cmd, … } to the core, read() the core's info. */
export type SpectralNode<P extends object> = EffectNode<P> & { command(msg: { cmd: string } & Record<string, unknown>): void };

/** Build a worklet effect around one spectral frame core. @tr Bir spektral çerçeve çekirdeği etrafında worklet efekti kur. */
export async function spectralEffect<P extends object>(ctx: BaseAudioContext, type: string, core: Readonly<Record<string, SpectralCore<P>>>, p: P): Promise<SpectralNode<P>> {
  const name = Object.keys(core)[0]!;
  const n = await workletNode(ctx, `m-${type}`, { fft, stftRun, stftSize, ...core }, spectralProcessor(name),
    { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
  let red = 0, info: Record<string, unknown> = {};
  n.port.onmessage = (e: MessageEvent<{ r: number; info: Record<string, unknown> | null }>) => { red = e.data.r; info = e.data.info ?? {}; };
  return {
    input: n, output: n,
    set: (q) => n.port.postMessage(q),
    command: (msg) => n.port.postMessage(msg),
    reduction: () => red,
    read: () => ({ ...info }),
    dispose: () => { n.port.onmessage = null; n.disconnect(); },
  };
}
