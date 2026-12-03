// LFOs and tempo for the modulation / space effects: an OscillatorNode whose PeriodicWave carries the shape and a phase
// offset (so two channels can run the same LFO a fixed angle apart), and note values → seconds for tempo sync.
//   const o = lfo(ctx, "triangle", 90); o.frequency.value = 2; o.connect(depth); depth.connect(node.param);
import { glide } from "./effect.ts";
import { clamp } from "../core/util.ts";

/** LFO shapes. @tr LFO biçimleri. */
export type LfoShape = "sine" | "triangle" | "square-soft";
export const LFO_SHAPES: readonly LfoShape[] = ["sine", "triangle", "square-soft"];

/** Fourier sine coefficients of a shape, peak-normalised to 1. */
function coeffs(shape: LfoShape): number[] {
  const b: number[] = [0, 1];
  if (shape === "triangle") for (let n = 3; n <= 9; n += 2) b[n] = ((n - 1) / 2 % 2 ? -1 : 1) / (n * n);
  if (shape === "square-soft") for (let n = 3; n <= 9; n += 2) { const x = Math.PI * n / 11; b[n] = Math.sin(x) / x / n; }
  for (let i = 0; i < b.length; i++) b[i] ??= 0;
  let peak = 0;
  for (let i = 0; i < 256; i++) { const x = (i / 256) * 2 * Math.PI; let s = 0; for (let n = 1; n < b.length; n++) s += b[n]! * Math.sin(n * x); peak = Math.max(peak, Math.abs(s)); }
  return b.map((v) => v / peak);
}

/** The PeriodicWave of a shape started `phase` degrees ahead (amplitude ±1). @tr Bir biçimin, `phase` derece önden başlayan dalgası. */
export function lfoWave(ctx: BaseAudioContext, shape: LfoShape, phase = 0): PeriodicWave {
  const b = coeffs(shape), ph = (phase * Math.PI) / 180;
  const real = new Float32Array(b.length), imag = new Float32Array(b.length);
  // b sin(n(x+φ)) = b cos(nφ) sin(nx) + b sin(nφ) cos(nx)
  for (let n = 1; n < b.length; n++) { imag[n] = b[n]! * Math.cos(n * ph); real[n] = b[n]! * Math.sin(n * ph); }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: true });
}

/** A started LFO oscillator (connect it through a depth gain to the param it moves). @tr Başlatılmış bir LFO osilatörü. */
export function lfo(ctx: BaseAudioContext, shape: LfoShape = "sine", phase = 0, rate = 1): OscillatorNode {
  const o = ctx.createOscillator();
  o.setPeriodicWave(lfoWave(ctx, shape, phase));
  o.frequency.value = rate;
  o.start();
  return o;
}

/** Note values for tempo sync ("d" dotted, "t" triplet). @tr Tempo eşlemesi için nota değerleri. */
export const NOTE_VALUES = ["1/1", "1/2", "1/2d", "1/2t", "1/4", "1/4d", "1/4t", "1/8", "1/8d", "1/8t", "1/16", "1/16d", "1/16t", "1/32"] as const;
export type NoteValue = (typeof NOTE_VALUES)[number];

/** Seconds of a note value at a tempo: 1/4 at 120 bpm = 0.5 s, 1/8d = 0.375 s, 1/4t = 0.333 s. @tr Bir nota değerinin süresi. */
export function noteSeconds(bpm: number, note: string): number {
  const m = /^1\/(\d+)([dt]?)$/.exec(note);
  const den = m ? Number(m[1]) : 4;
  const base = (60 / Math.max(1, bpm)) * (4 / den);
  return m?.[2] === "d" ? base * 1.5 : m?.[2] === "t" ? (base * 2) / 3 : base;
}

/** Stop and disconnect nodes, ignoring ones already stopped. @tr Düğümleri durdur ve ayır. */
export function release(...nodes: AudioNode[]): void {
  for (const n of nodes) {
    try { (n as OscillatorNode).stop?.(); } catch { /* not started / stopped */ }
    try { n.disconnect(); } catch { /* idle */ }
  }
}

/** A modulated delay per channel (chorus, flanger, vibrato): split → delay ± LFO·depth (right LFO `spread`° ahead) →
 *  merge, with an optional feedback loop and a dry / wet blend: out = (dry + w·wet) / (1 + w). @tr Kanal başına modüleli gecikme. */
export interface StereoMod {
  input: GainNode; output: GainNode;
  lines: readonly [DelayNode, DelayNode]; depth: readonly [GainNode, GainNode]; lfos: readonly [OscillatorNode, OscillatorNode];
  /** Set the base delay and swing (s), rate (Hz), shape and spread (°). */
  sweep(base: number, swing: number, rate: number, r: number): void;
  shape(shape: LfoShape, spread: number): void;
  /** Feedback −0.99…0.99; the loop is connected only while ≠ 0 (a delay in a cycle cannot go under 128 frames). */
  feedback(fb: number, r: number): void;
  /** Wet blend 0–1 (dry kept), or `null`: wet only. */
  blend(w: number | null, r: number): void;
  dispose(): void;
}
export function stereoMod(ctx: BaseAudioContext, maxDelay: number, shape: LfoShape = "sine", spread = 0): StereoMod {
  const input = channels(ctx, 2), output = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain();
  const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
  const lines = [ctx.createDelay(maxDelay), ctx.createDelay(maxDelay)] as const;
  const depth = [ctx.createGain(), ctx.createGain()] as const, fbs = [ctx.createGain(), ctx.createGain()] as const;
  const pair = lfoPair(ctx, shape, spread), lfos = pair.lfos;
  input.connect(dry); dry.connect(output);
  input.connect(split);
  for (let i = 0; i < 2; i++) {
    split.connect(lines[i]!, i);
    lines[i]!.connect(merge, 0, i);
    lfos[i]!.connect(depth[i]!); depth[i]!.connect(lines[i]!.delayTime);
    fbs[i]!.gain.value = 0;
  }
  merge.connect(wet); wet.connect(output);
  let looped = false;
  return {
    input, output, lines, depth, lfos,
    sweep(base, swing, rate, r) {
      for (let i = 0; i < 2; i++) { glide(lines[i]!.delayTime, base, ctx, r); glide(depth[i]!.gain, swing, ctx, r); }
      pair.rate(rate, r);
    },
    shape: pair.shape,
    feedback(fb, r) {
      const on = Math.abs(fb) > 1e-3;
      if (on !== looped) {
        for (let i = 0; i < 2; i++) { if (on) { lines[i]!.connect(fbs[i]!); fbs[i]!.connect(lines[i]!); } else { try { fbs[i]!.disconnect(); lines[i]!.disconnect(fbs[i]!); } catch { /* idle */ } } }
        looped = on;
      }
      for (const f of fbs) glide(f.gain, clamp(fb, -0.99, 0.99), ctx, r);
    },
    blend: (w, r) => blend(ctx, dry, wet, w, r),
    dispose: () => release(...lfos, input, output, dry, wet, split, merge, ...lines, ...depth, ...fbs),
  };
}

/** Two LFOs in lock-step, the right one `spread` degrees ahead (stereo phase). @tr Kilitli iki LFO, sağdaki `spread` derece önde. */
export interface LfoPair {
  lfos: readonly [OscillatorNode, OscillatorNode];
  rate(hz: number, r: number): void;
  /** Change shape / spread (rewrites the waves only when they change). */
  shape(shape: LfoShape, spread: number): void;
}
export function lfoPair(ctx: BaseAudioContext, shape: LfoShape, spread: number, rate = 1): LfoPair {
  const lfos = [lfo(ctx, shape, 0, rate), lfo(ctx, shape, spread, rate)] as const;
  let cur = { shape, spread };
  return {
    lfos,
    rate(hz, r) { for (const o of lfos) glide(o.frequency, hz, ctx, r); },
    shape(s, sp) {
      if (s === cur.shape && sp === cur.spread) return;
      if (s !== cur.shape) lfos[0].setPeriodicWave(lfoWave(ctx, s, 0));
      lfos[1].setPeriodicWave(lfoWave(ctx, s, sp));
      cur = { shape: s, spread: sp };
    },
  };
}

/** Dry / wet gains for a wet blend w: (dry + w·wet) / (1 + w); `null`: wet only. @tr Kuru / ıslak harman kazançları. */
export function blend(ctx: BaseAudioContext, dry: GainNode, wet: GainNode, w: number | null, r: number): void {
  const d = w === null ? 0 : 1 / (1 + w), v = w === null ? 1 : w / (1 + w);
  glide(dry.gain, d, ctx, r); glide(wet.gain, v, ctx, r);
}

/** A node that takes any input as `channels` channels (speakers up/down-mix). @tr Girişi `channels` kanala çeviren düğüm. */
export function channels(ctx: BaseAudioContext, n: 1 | 2): GainNode {
  const g = ctx.createGain();
  g.channelCount = n; g.channelCountMode = "explicit"; g.channelInterpretation = "speakers";
  return g;
}
