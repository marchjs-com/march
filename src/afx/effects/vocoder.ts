// Vocoder: the classic singing-synth voice. The input (modulator) is split into 16–24 log-spaced bands; each band's
// envelope opens the same band of an internal carrier (a saw chord on `note`, one saw, or noise for a whisper). An
// AudioWorklet around `vocoderDsp` (two 2-pole band-passes per band and side, polyBLEP saws).
import { defineAudioEffect } from "../effect.ts";
import { blockEffect } from "./voice-kit.ts";

export type VocoderCarrier = "chord" | "saw" | "noise";
export interface VocoderParams { note: number; carrier: VocoderCarrier; bands: number; release: number }
interface VocState { B: number; sr: number; c: Float64Array; z: Float64Array; e: Float64Array; ph: Float64Array; seed: number }

/** One block of vocoding (state: start with {}). Mono out on every channel. */
export function vocoderDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: VocoderParams, st: Partial<VocState>, sr: number): void {
  const B = Math.max(4, Math.min(32, Math.round(p.bands)));
  if (st.B !== B || st.sr !== sr) {
    const lo = 110, hi = Math.min(8000, sr * 0.45), q = Math.pow(hi / lo, 1 / (B - 1)), Q = (Math.sqrt(q) / (q - 1)) * 1.3;
    const c = new Float64Array(B * 3);
    for (let b = 0; b < B; b++) {
      const w = (2 * Math.PI * lo * Math.pow(q, b)) / sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al;
      c[b * 3] = al / a0; c[b * 3 + 1] = (-2 * Math.cos(w)) / a0; c[b * 3 + 2] = (1 - al) / a0;
    }
    st.B = B; st.sr = sr; st.c = c; st.z = new Float64Array(B * 8); st.e = new Float64Array(B);
    st.ph ??= Float64Array.of(0, 0.31, 0.57, 0.83); st.seed ??= 22222;
  }
  const s = st as VocState, c = s.c, z = s.z, e = s.e, ph = s.ph;
  const iv = p.carrier === "chord" ? [0, 4, 7, 12] : [0], V = p.carrier === "noise" ? 0 : iv.length;
  const dt = iv.map((k) => (440 * Math.pow(2, (p.note - 69 + k) / 12)) / sr);
  const att = Math.exp(-1 / (0.002 * sr)), rel = Math.exp(-1 / (Math.max(0.005, p.release / 1000) * sr));
  const gain = 28 / Math.sqrt(Math.max(1, V)), y0 = outs[0]!;
  let seed = s.seed;
  for (let i = 0; i < n; i++) {
    let m = 0, k = 0;
    for (let ch = 0; ch < ins.length; ch++) { const x = ins[ch]; if (x) { m += x[i]!; k++; } }
    if (k) m /= k;
    // carrier
    let car = 0;
    if (!V) { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; car = (seed / 2147483648) * 0.6; }
    for (let v = 0; v < V; v++) {
      const d = dt[v]!;
      let t = ph[v]! + d;
      if (t >= 1) t -= 1;
      ph[v] = t;
      let sw = 2 * t - 1;
      if (t < d) { const u = t / d; sw -= u + u - u * u - 1; } else if (t > 1 - d) { const u = (t - 1) / d; sw -= u * u + u + u + 1; }
      car += sw;
    }
    let out = 0;
    for (let b = 0; b < B; b++) {
      const b0 = c[b * 3]!, a1 = c[b * 3 + 1]!, a2 = c[b * 3 + 2]!, o = b * 8;
      // band-pass (b1 = 0, b2 = −b0), two sections each for the modulator (z o..o+3) and the carrier (z o+4..o+7)
      let u = m, yy = b0 * u + z[o]!; z[o] = -a1 * yy + z[o + 1]!; z[o + 1] = -b0 * u - a2 * yy; u = yy;
      yy = b0 * u + z[o + 2]!; z[o + 2] = -a1 * yy + z[o + 3]!; z[o + 3] = -b0 * u - a2 * yy; u = yy;
      let w = car; yy = b0 * w + z[o + 4]!; z[o + 4] = -a1 * yy + z[o + 5]!; z[o + 5] = -b0 * w - a2 * yy; w = yy;
      yy = b0 * w + z[o + 6]!; z[o + 6] = -a1 * yy + z[o + 7]!; z[o + 7] = -b0 * w - a2 * yy; w = yy;
      const a = Math.abs(u), en = e[b]!, ne = a > en ? a + att * (en - a) : a + rel * (en - a);
      e[b] = ne;
      out += w * ne;
    }
    y0[i] = out * gain;
  }
  for (let ch = 1; ch < outs.length; ch++) outs[ch]!.set(y0.subarray(0, n));
  s.seed = seed;
}

export const vocoder = defineAudioEffect<VocoderParams>({
  type: "vocoder",
  label: "Vocoder",
  group: "voice",
  desc: "Your voice played by a synth: talk and it sings.",
  defaults: { note: 45, carrier: "chord", bands: 20, release: 40 },
  params: {
    note: { min: 24, max: 72, step: 1, label: "Carrier note" },
    carrier: { kind: "choice", options: ["chord", "saw", "noise"], labels: ["Saw chord", "Saw", "Noise (whisper)"] },
    bands: { min: 16, max: 24, step: 1 },
    release: { min: 5, max: 200, step: 1, unit: "ms" },
  },
  create: (ctx, p) => blockEffect(ctx, "vocoder", { vocoderDsp }, {}, p),
});
