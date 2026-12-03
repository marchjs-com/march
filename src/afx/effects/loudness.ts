// Loudness normalization: measures the input per ITU-R BS.1770-4 / EBU R128 (K-weighting, 400 ms momentary, 3 s
// short-term, gated integrated, loudness range, 4× true peak) and glides a gain toward a target LUFS, never boosting
// by more than `maxGain`. Put a limiter after it when boosting quiet material. An AudioWorklet around `lufsMeter` and
// `loudnessDsp`; read() reports the input's loudness and the gain applied (output loudness ≈ input + gain).
import { defineAudioEffect } from "../effect.ts";
import { workletNode } from "../worklet.ts";

/** A loudness meter (pure, self-contained). @tr Bir ses yüksekliği ölçer. */
export interface LufsMeter {
  /** Feed a block (right omitted: mono). */
  push(left: Float32Array, right?: Float32Array): void;
  /** Momentary loudness (last 400 ms), LUFS. */
  momentary(): number;
  /** Short-term loudness (last 3 s), LUFS. */
  shortTerm(): number;
  /** Integrated loudness (gated: −70 LUFS absolute, −10 LU relative), LUFS. */
  integrated(): number;
  /** Loudness range (EBU Tech 3342), LU. */
  range(): number;
  /** Highest true peak so far (4× oversampled), dBTP. */
  truePeak(): number;
}

/**
 * BS.1770-4 loudness meter at a sample rate. Channels are weighted 1 (left, right), so a sine at X dBFS (peak) in
 * both channels reads X LUFS and in one channel X − 3.01 LUFS (997 Hz at −20 dBFS: −20.0 stereo, −23.0 left only).
 * @tr BS.1770-4 ses yüksekliği ölçer.
 */
export function lufsMeter(sampleRate: number): LufsMeter {
  const sr = sampleRate;
  // K-weighting: high shelf (head) + high-pass (RLB), designed for any rate (gives the spec's 48 kHz coefficients); the
  // same design as march/audio's kWeighting(), written out here because a worklet core is self-contained (no imports)
  let K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = 0.7071752369554196;
  const Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const f1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0] as const;
  K = Math.tan(Math.PI * 38.13547087602444 / sr); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K;
  const f2 = [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0] as const;
  const z = new Float64Array(8);
  // true peak: 4× windowed-sinc interpolation, 12 taps per phase
  const TAPS = 12, tc = new Float64Array(3 * TAPS), hist = [new Float64Array(2 * TAPS), new Float64Array(2 * TAPS)];
  for (let f = 1; f < 4; f++) {
    let s = 0;
    for (let j = 0; j < TAPS; j++) {
      const u = 5 + f / 4 - j, v = (u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u)) * 0.5 * (1 + Math.cos(Math.PI * u / 6.5));
      tc[(f - 1) * TAPS + j] = v; s += v;
    }
    for (let j = 0; j < TAPS; j++) tc[(f - 1) * TAPS + j] = tc[(f - 1) * TAPS + j]! / s;
  }
  let hp = 0, peak = 0;
  // 100 ms sub-blocks; the last 30 kept (3 s)
  const SUB = Math.max(1, Math.round(sr * 0.1)), ring = new Float64Array(30);
  let count = 0, acc = 0, accN = 0, mom = 0, sht = 0;
  // gating blocks (400 ms, 75 % overlap) in 0.05 LU bins from −70 LUFS: count and energy (exact sums, bounded memory)
  const NB = 1800, hE = new Float64Array(NB), hN = new Float64Array(NB);
  // short-term values for the loudness range, 0.1 LU bins
  const NR = 900, rE = new Float64Array(NR), rN = new Float64Array(NR);
  const lufs = (pw: number): number => (pw > 0 ? -0.691 + 10 * Math.log10(pw) : -Infinity);
  const mean = (k: number): number => { let s = 0; for (let j = 1; j <= k; j++) s += ring[(count - j) % 30]!; return s / k; };
  const kw = (x: number, c: number): number => {
    const o = c * 4;
    let y = f1[0] * x + z[o]!; z[o] = f1[1] * x - f1[3] * y + z[o + 1]!; z[o + 1] = f1[2] * x - f1[4] * y;
    const v = y; y = v + z[o + 2]!; z[o + 2] = -2 * v - f2[3] * y + z[o + 3]!; z[o + 3] = v - f2[4] * y;
    return y * y;
  };
  const tp = (x: number, c: number): void => {
    // history written twice (hp and hp + TAPS): the last TAPS samples are always contiguous from hp + 1
    const h = hist[c]!;
    h[hp] = x; h[hp + TAPS] = x;
    let a = Math.abs(x);
    for (let f = 0; f < 3; f++) {
      let v = 0;
      for (let j = 0, o = f * TAPS, k = hp + 1; j < TAPS; j++) v += h[k + j]! * tc[o + j]!;
      v = Math.abs(v); if (v > a) a = v;
    }
    if (a > peak) peak = a;
  };
  const sub = (e: number): void => {
    ring[count % 30] = e; count++;
    if (count >= 4) {
      mom = mean(4);
      const l = lufs(mom);
      if (l > -70) { const b = Math.min(NB - 1, Math.floor((l + 70) / 0.05)); hE[b] = hE[b]! + mom; hN[b] = hN[b]! + 1; }
    }
    if (count >= 30) {
      sht = mean(30);
      const l = lufs(sht);
      if (l > -70) { const b = Math.min(NR - 1, Math.floor((l + 70) / 0.1)); rE[b] = rE[b]! + sht; rN[b] = rN[b]! + 1; }
    }
  };
  return {
    push(left, right) {
      const n = left.length;
      for (let i = 0; i < n; i++) {
        let e = kw(left[i]!, 0);
        tp(left[i]!, 0);
        if (right) { e += kw(right[i]!, 1); tp(right[i]!, 1); }
        hp = (hp + 1) % TAPS;
        acc += e;
        if (++accN === SUB) { sub(acc / SUB); acc = 0; accN = 0; }
      }
    },
    momentary: () => (count >= 4 ? lufs(mom) : -Infinity),
    shortTerm: () => (count >= 30 ? lufs(sht) : -Infinity),
    integrated() {
      let e = 0, n = 0;
      for (let b = 0; b < NB; b++) { e += hE[b]!; n += hN[b]!; }
      if (!n) return -Infinity;
      const gate = lufs(e / n) - 10;
      e = 0; n = 0;
      for (let b = 0; b < NB; b++) if (-70 + (b + 0.5) * 0.05 > gate) { e += hE[b]!; n += hN[b]!; }
      return n ? lufs(e / n) : -Infinity;
    },
    range() {
      let e = 0, n = 0;
      for (let b = 0; b < NR; b++) { e += rE[b]!; n += rN[b]!; }
      if (!n) return 0;
      const gate = lufs(e / n) - 20;
      let from = 0;
      while (from < NR && -70 + (from + 0.5) * 0.1 <= gate) from++;
      let total = 0;
      for (let b = from; b < NR; b++) total += rN[b]!;
      if (total < 2) return 0;
      let run = 0, lo = NaN, hi = NaN;
      for (let b = from; b < NR; b++) {
        run += rN[b]!;
        if (Number.isNaN(lo) && run >= total * 0.1) lo = b;
        if (Number.isNaN(hi) && run >= total * 0.95) hi = b;
      }
      return (hi - lo) * 0.1;
    },
    truePeak: () => (peak > 0 ? 20 * Math.log10(peak) : -Infinity),
  };
}

export interface LoudnessParams { target: number; mode: "integrated" | "short-term"; maxGain: number; speed: number }
interface LoudnessState { m: LufsMeter; g: number; want: number }

/** One block: measure the input, glide the gain toward target − loudness (dB, at most +maxGain, at least −30), apply it. Returns the gain in dB. */
export function loudnessDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: LoudnessParams, st: LoudnessState, sr: number): number {
  const m = st.m, l = ins[0];
  if (!l) { for (const y of outs) y.fill(0); return st.g; }
  m.push(l.subarray(0, n), ins[1]?.subarray(0, n));
  const I = m.integrated(), S = m.shortTerm(), M = m.momentary();
  const src = p.mode === "short-term" ? (S > -Infinity ? S : M) : I > -Infinity ? I : S > -Infinity ? S : M;
  // silence (below −60 LUFS momentary) holds the gain: no pumping up between phrases
  if (M > -60 && src > -Infinity) st.want = Math.max(-30, Math.min(Math.max(0, p.maxGain), p.target - src));
  const g0 = st.g, g1 = g0 + (st.want - g0) * (1 - Math.exp(-n / (Math.max(0.05, p.speed) * sr)));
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
    const n = o[0].length, g = loudnessDsp(i, o, n, this.p, this.s, sampleRate), m = this.s.m;
    if ((this.k += n) >= sampleRate / 10) {
      this.k = 0;
      this.port.postMessage({ integrated: m.integrated(), momentary: m.momentary(), shortTerm: m.shortTerm(), range: m.range(), truePeak: m.truePeak(), gain: g });
    }
    return true;
  }
}`;

/** Common delivery targets (LUFS integrated, dBTP ceiling). @tr Yaygın teslim hedefleri. */
export const LOUDNESS_TARGETS: readonly { id: string; label: string; lufs: number; truePeak: number }[] = [
  { id: "streaming", label: "Music streaming", lufs: -14, truePeak: -1 },
  { id: "video", label: "Video sharing", lufs: -14, truePeak: -1 },
  { id: "podcast", label: "Podcast", lufs: -16, truePeak: -1 },
  { id: "speech", label: "Audiobook / spoken word", lufs: -18, truePeak: -3 },
  { id: "broadcast", label: "Broadcast (EBU R128)", lufs: -23, truePeak: -1 },
  { id: "broadcast-us", label: "US broadcast (ATSC A/85)", lufs: -24, truePeak: -2 },
];

export const loudness = defineAudioEffect<LoudnessParams>({
  type: "loudness",
  label: "Loudness normalizer",
  group: "mastering",
  desc: "Brings the sound to a target loudness (LUFS).",
  defaults: { target: -14, mode: "integrated", maxGain: 12, speed: 3 },
  params: {
    target: { min: -36, max: -6, step: 0.5, unit: "LUFS" },
    mode: { kind: "choice", options: ["integrated", "short-term"], labels: ["Integrated", "Short-term"] },
    maxGain: { min: 0, max: 24, step: 0.5, unit: "dB" },
    speed: { min: 0.5, max: 20, step: 0.5, unit: "s", log: true },
  },
  async create(ctx, p) {
    const n = await workletNode(ctx, "m-loudness", { lufsMeter, loudnessDsp }, PROC,
      { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
    let last: Record<string, number> = { integrated: -Infinity, momentary: -Infinity, shortTerm: -Infinity, gain: 0 };
    n.port.onmessage = (e: MessageEvent<Record<string, number>>) => { last = e.data; };
    return {
      input: n, output: n,
      set: (q) => n.port.postMessage(q),
      read: () => ({ ...last }),
      dispose: () => { n.port.onmessage = null; n.disconnect(); },
    };
  },
});
