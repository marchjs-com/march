// Shared pieces of the character effects (distortion, overdrive, lofi, telephone, radio, megaphone, vinyl, cassette):
// waveshaper curves, seeded noise, filters and a wow & flutter delay.
import { glide } from "../effect.ts";
import { lfo, release } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

/** Waveshaper curve families. @tr Dalga biçimlendirici eğrileri. */
export type CurveKind = "soft" | "hard" | "fuzz" | "tube" | "tape" | "diode";

/** A WaveShaper curve: `drive` 0–1 (gain 1–50×) into the shape, peak-normalised to ±1. Pure. @tr Bir dalga biçimlendirici eğrisi. */
export function distortionCurve(kind: CurveKind, drive: number, size = 2049): Float32Array<ArrayBuffer> {
  const d = clamp(drive, 0, 1), k = 1 + 49 * d * d, c = new Float32Array(size);
  let peak = 1e-9;
  for (let i = 0; i < size; i++) {
    const v = k * ((i / (size - 1)) * 2 - 1);
    let y: number;
    if (kind === "hard") y = clamp(v, -1, 1);
    else if (kind === "fuzz") { const a = 2 * v; y = Math.max(-0.7, Math.min(0.85, a >= 0 ? 1 - Math.exp(-a) : -0.6 * (1 - Math.exp(1.8 * a)))); }
    else if (kind === "tube") y = Math.tanh(v + 0.35) - Math.tanh(0.35);
    else if (kind === "tape") y = 0.7 * Math.tanh(v) + (0.3 * v) / (1 + Math.abs(v));
    else if (kind === "diode") y = v >= 0 ? Math.tanh(v) : Math.tanh(0.75 * v) / 0.75;
    else y = Math.tanh(v);
    c[i] = y;
    peak = Math.max(peak, Math.abs(y));
  }
  for (let i = 0; i < size; i++) c[i] = c[i]! / peak;
  return c;
}

/** What a WaveShaperNode does with one sample (linear interpolation in the curve). @tr Bir örneğe eğriyi uygula. */
export function applyCurve(curve: Float32Array, x: number): number {
  const n = curve.length, v = ((clamp(x, -1, 1) + 1) / 2) * (n - 1), i = Math.floor(v), f = v - i;
  return i >= n - 1 ? curve[n - 1]! : curve[i]! * (1 - f) + curve[i + 1]! * f;
}

/** Seeded uniform random numbers in [0, 1) (mulberry32): the same seed gives the same noise. @tr Tohumlu rastgele sayılar. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An AudioBuffer of the given channel data. @tr Kanal verisinden bir AudioBuffer. */
export function bufferOf(ctx: BaseAudioContext, data: readonly Float32Array<ArrayBuffer>[]): AudioBuffer {
  const b = ctx.createBuffer(data.length, data[0]!.length, ctx.sampleRate);
  data.forEach((d, c) => b.copyToChannel(d, c));
  return b;
}

/** Seeded white noise, `seconds` long (±1 uniform). Pure. @tr Tohumlu beyaz gürültü. */
export function whiteNoise(sampleRate: number, seconds: number, seed: number, channels = 2): Float32Array<ArrayBuffer>[] {
  const rnd = seeded(seed), n = Math.max(1, Math.round(seconds * sampleRate));
  return Array.from({ length: channels }, () => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1; return x; });
}

/** A started, looping buffer source into `to`. @tr Döngüde çalan bir kaynak. */
export function loopSource(ctx: BaseAudioContext, buffer: AudioBuffer, to: AudioNode): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = buffer; s.loop = true; s.connect(to); s.start();
  return s;
}

/** A BiquadFilterNode. `q` for low/high-pass is in dB in Web Audio: −3.01 is Butterworth. @tr Bir biquad süzgeci. */
export function biquad(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, q?: number, gain?: number): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = frequency;
  if (q !== undefined) f.Q.value = q;
  if (gain !== undefined) f.gain.value = gain;
  return f;
}

/** Connect nodes in a row; returns the last. @tr Düğümleri sırayla bağla. */
export function series(...nodes: AudioNode[]): AudioNode {
  for (let i = 1; i < nodes.length; i++) nodes[i - 1]!.connect(nodes[i]!);
  return nodes[nodes.length - 1]!;
}

/** Tone knob 0–1 → low-pass cutoff 500 Hz … 19.7 kHz (exponential). @tr Ton düğmesi → kesim frekansı. */
export const toneHz = (t: number): number => 500 * Math.pow(2, clamp(t, 0, 1) * 5.3);

/** Delay swing (s) for a pitch swing of ± cents at `hz`. */
const swing = (cents: number, hz: number): number => (Math.pow(2, Math.abs(cents) / 1200) - 1) / (2 * Math.PI * hz);

/** Tape / turntable speed drift: one delay swung by a slow (wow) and a fast (flutter) LFO, both channels together. @tr Vov ve flatır. */
export interface Wobble { node: DelayNode; set(wowCents: number, flutterCents: number, r: number): void; dispose(): void }
export function wobble(ctx: BaseAudioContext, wowHz = 0.55, flutterHz = 8): Wobble {
  const d = ctx.createDelay(0.2), a = lfo(ctx, "sine", 0, wowHz), b = lfo(ctx, "triangle", 0, flutterHz), ga = ctx.createGain(), gb = ctx.createGain();
  ga.gain.value = 0; gb.gain.value = 0;
  a.connect(ga); ga.connect(d.delayTime); b.connect(gb); gb.connect(d.delayTime);
  return {
    node: d,
    set(wow, flutter, r) {
      const sa = Math.min(0.08, swing(wow, wowHz)), sb = Math.min(0.01, swing(flutter, flutterHz));
      glide(d.delayTime, sa + sb + 0.002, ctx, r); glide(ga.gain, sa, ctx, r); glide(gb.gain, sb, ctx, r);
    },
    dispose: () => release(a, b, ga, gb, d),
  };
}
