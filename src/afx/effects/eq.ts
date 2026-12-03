// Parametric EQ: any number of bands as the browser's own BiquadFilters in series, plus an output gain. Changed values
// glide in place; a changed band list (count, a type, a band on / off) builds a new series and crossfades to it, so
// nothing clicks. `eqResponse` computes the curve the panel draws from the same (RBJ / Web Audio) formulas.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";

/** Band shapes. @tr Bant biçimleri. */
export type EqType = "peaking" | "lowshelf" | "highshelf" | "highpass" | "lowpass" | "notch" | "bandpass";
/** One EQ band (q: linear; shelves have the Web Audio fixed slope). @tr Bir EQ bandı. */
export interface EqBand { type: EqType; freq: number; gain: number; q: number; on?: boolean | undefined }
export interface EqParams { bands: EqBand[]; output: number }
/** A named EQ setting. @tr Adlı bir EQ ayarı. */
export interface EqPreset { name: string; bands: readonly EqBand[]; output?: number | undefined }

/**
 * Normalized biquad coefficients [b0, b1, b2, a1, a2] of a band, as a Web Audio BiquadFilterNode computes them (q
 * linear for every type; shelves use slope 1). Self-contained: the dynamic EQ worklet embeds it.
 * @tr Bir bandın biquad katsayıları.
 */
export function biquadCoefs(type: string, freq: number, gain: number, q: number, sr: number, out: Float64Array): Float64Array {
  const w = 2 * Math.PI * Math.min(Math.max(freq, 1), sr * 0.4999) / sr, c = Math.cos(w), s = Math.sin(w);
  const A = Math.pow(10, gain / 40), al = s / (2 * Math.max(1e-4, q));
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === "lowpass") { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === "highpass") { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === "bandpass") { b0 = al; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === "notch") { b0 = 1; b1 = -2 * c; b2 = 1; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === "peaking") { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else if (type === "lowshelf" || type === "highshelf") {
    const k = Math.sqrt(A) * s * Math.SQRT2, hi = type === "highshelf" ? -1 : 1;
    b0 = A * ((A + 1) - hi * (A - 1) * c + k); b1 = hi * 2 * A * ((A - 1) - hi * (A + 1) * c); b2 = A * ((A + 1) - hi * (A - 1) * c - k);
    a0 = (A + 1) + hi * (A - 1) * c + k; a1 = -hi * 2 * ((A - 1) + hi * (A + 1) * c); a2 = (A + 1) + hi * (A - 1) * c - k;
  }
  out[0] = b0 / a0; out[1] = b1 / a0; out[2] = b2 / a0; out[3] = a1 / a0; out[4] = a2 / a0;
  return out;
}

/** Magnitude response in dB of the bands that are on, at each frequency (Hz). Pure. @tr Bantların dB yanıtı. */
export function eqResponse(bands: readonly EqBand[], freqs: ArrayLike<number>, sampleRate: number): Float32Array {
  const res = new Float32Array(freqs.length), k = new Float64Array(5);
  for (const b of bands) {
    if (b.on === false) continue;
    biquadCoefs(b.type, b.freq, b.gain, b.q, sampleRate, k);
    const [b0, b1, b2, a1, a2] = k as unknown as [number, number, number, number, number];
    for (let i = 0; i < freqs.length; i++) {
      const w = 2 * Math.PI * freqs[i]! / sampleRate, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
      const nr = b0 + b1 * c1 + b2 * c2, ni = b1 * s1 + b2 * s2, dr = 1 + a1 * c1 + a2 * c2, di = a1 * s1 + a2 * s2;
      res[i] = res[i]! + 10 * Math.log10(Math.max(1e-30, (nr * nr + ni * ni) / Math.max(1e-30, dr * dr + di * di)));
    }
  }
  return res;
}

const band = (type: EqType, freq: number, gain = 0, q = 0.7071): EqBand => ({ type, freq, gain, q });

/** Tasteful starting points. @tr Zevkli başlangıç ayarları. */
export const EQ_PRESETS: readonly EqPreset[] = [
  { name: "Flat", bands: [band("lowshelf", 100), band("peaking", 400, 0, 1), band("peaking", 2500, 0, 1), band("highshelf", 8000)] },
  { name: "Bass boost", bands: [band("highpass", 25), band("lowshelf", 110, 5), band("peaking", 300, -1.5, 1)], output: -2 },
  { name: "Vocal presence", bands: [band("highpass", 80), band("peaking", 250, -2, 1.2), band("peaking", 3000, 3, 1), band("highshelf", 10000, 1.5)], output: -1 },
  { name: "Warm", bands: [band("lowshelf", 180, 2.5), band("peaking", 900, 0.5, 0.8), band("highshelf", 6500, -2.5)] },
  { name: "Bright", bands: [band("peaking", 300, -1, 1), band("peaking", 5000, 2, 0.9), band("highshelf", 11000, 3.5)], output: -1.5 },
  { name: "Loudness", bands: [band("lowshelf", 90, 5), band("peaking", 1000, -1.5, 0.7), band("highshelf", 9000, 4)], output: -3 },
  { name: "Clarity", bands: [band("highpass", 40), band("peaking", 350, -3, 1.4), band("peaking", 2200, 1.5, 1), band("highshelf", 12000, 1.5)] },
  { name: "Voice over", bands: [band("highpass", 90), band("lowshelf", 160, 1.5), band("peaking", 400, -2.5, 1.5), band("peaking", 4500, 2, 1.2), band("highshelf", 12000, 2)], output: -1 },
];

const SHAPED: ReadonlySet<string> = new Set(["peaking", "lowshelf", "highshelf"]);
const shape = (bands: readonly EqBand[]): string => bands.map((b) => (b.on === false ? "-" : b.type)).join();

export const eq = defineAudioEffect<EqParams>({
  type: "eq",
  label: "Equalizer",
  group: "eq",
  desc: "Shapes the tone with any number of bands.",
  defaults: { bands: EQ_PRESETS[0]!.bands.map((b) => ({ ...b })), output: 0 },
  params: {
    bands: { kind: "data", label: "Bands" },
    output: { min: -24, max: 24, step: 0.1, unit: "dB", centered: true },
  },
  identity: (p) => !p.output && p.bands.every((b) => b.on === false || (SHAPED.has(b.type) && !b.gain)),
  create(ctx, p) {
    const input = ctx.createGain(), output = ctx.createGain(), nyq = ctx.sampleRate / 2;
    interface Series { fs: BiquadFilterNode[]; fade: GainNode; head: AudioNode; key: string }
    const write = (f: BiquadFilterNode, b: EqBand, r: number): void => {
      glide(f.frequency, Math.min(Math.max(b.freq, 10), nyq * 0.999), ctx, r);
      // Web Audio reads the Q of low / high-pass in dB
      glide(f.Q, b.type === "lowpass" || b.type === "highpass" ? 20 * Math.log10(Math.max(1e-4, b.q)) : Math.max(1e-4, b.q), ctx, r);
      if (SHAPED.has(b.type)) glide(f.gain, b.gain, ctx, r);
    };
    const series = (bands: readonly EqBand[], start: number): Series => {
      const fade = ctx.createGain();
      fade.gain.value = start;
      const fs = bands.filter((b) => b.on !== false).map((b) => { const f = ctx.createBiquadFilter(); f.type = b.type; write(f, b, 0); return f; });
      let prev: AudioNode = input;
      for (const f of fs) { prev.connect(f); prev = f; }
      prev.connect(fade); fade.connect(output);
      return { fs, fade, head: fs[0] ?? fade, key: shape(bands) };
    };
    const drop = (s: Series): void => {
      try { input.disconnect(s.head); } catch { /* gone */ }
      for (const f of s.fs) f.disconnect();
      s.fade.disconnect();
    };
    let cur = series(p.bands, 1);
    const old = new Set<{ s: Series; t: ReturnType<typeof setTimeout> | undefined }>();
    output.gain.value = dbToGain(p.output);
    const set = (q: EqParams, r = 0): void => {
      glide(output.gain, dbToGain(q.output), ctx, r);
      if (shape(q.bands) === cur.key) {
        const on = q.bands.filter((b) => b.on !== false);
        cur.fs.forEach((f, i) => write(f, on[i]!, r));
        return;
      }
      // a new series, crossfaded in
      const x = Math.max(0.03, r), prev = cur;
      cur = series(q.bands, 0);
      glide(cur.fade.gain, 1, ctx, x); glide(prev.fade.gain, 0, ctx, x);
      const e: { s: Series; t: ReturnType<typeof setTimeout> | undefined } = { s: prev, t: undefined };
      e.t = setTimeout(() => { old.delete(e); drop(prev); }, x * 1000 + 40);
      old.add(e);
    };
    return {
      input, output, set,
      dispose: () => {
        for (const e of old) { clearTimeout(e.t); drop(e.s); }
        old.clear(); drop(cur); input.disconnect(); output.disconnect();
      },
    };
  },
});
