// Accessibility effects: graphs on the fake AudioContext, the clarity curve, the mono matrix, and the ear-safety
// worklet source run over loud reference signals (ceiling never exceeded, long-term loudness capped).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { audioEffectDef } from "../effect.ts";
import { eqResponse } from "./eq.ts";
import { lufsMeter } from "./loudness.ts";
import { clarity, clarityBands, clarityDynamics } from "./clarity.ts";
import { mono, monoMatrix } from "./mono.ts";
import { earSafety, earSafetyDsp, earSafetyLevels } from "./ear-safety.ts";

const SR = 48000;
const ALL = [clarity, mono, earSafety];
const noise = (amp, secs, seed = 1) => { let s = seed; const n = Math.round(secs * SR), x = new Float32Array(n); for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; x[i] = amp * (s / 2 ** 32 * 2 - 1); } return x; };
const peak = (x, from = 0) => { let m = 0; for (let i = from; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return m; };

async function processor(fx, params = {}, sr = SR) {
  const ctx = fakeAudioContext({ sampleRate: sr });
  let blob;
  const orig = URL.createObjectURL;
  URL.createObjectURL = (b) => { blob = b; return orig(b); };
  let node;
  try { node = await fx.def.create(ctx, { ...fx.def.defaults, ...params }); } finally { URL.createObjectURL = orig; }
  const src = await blob.text();
  let K;
  class AudioWorkletProcessor { constructor() { const sent = []; this.port = { sent, postMessage: (m) => sent.push(m), onmessage: null }; } }
  new Function("registerProcessor", "AudioWorkletProcessor", "sampleRate", src)((_, k) => { K = k; }, AudioWorkletProcessor, sr);
  const proc = new K({ processorOptions: { p: { ...fx.def.defaults, ...params } } });
  const run = (inputs, channels = 2) => {
    const len = inputs[0].length, outs = Array.from({ length: channels }, () => new Float32Array(len));
    for (let s = 0; s < len; s += 128) {
      const e = Math.min(len, s + 128);
      proc.process([inputs.map((x) => x.subarray(s, e))], [outs.map((y) => y.subarray(s, e))], {});
    }
    return outs;
  };
  return { ctx, node, proc, run };
}

test("access effects: registered, defaults within ranges, graph", async () => {
  for (const fx of ALL) {
    const d = fx.def;
    assert.equal(audioEffectDef(d.type), d);
    assert.equal(d.group, "access");
    for (const [k, v] of Object.entries(d.defaults)) {
      const spec = d.params[k];
      assert.ok(spec, `${d.type}.${k}`);
      if (spec.kind === "choice") assert.ok(spec.options.includes(v));
      else assert.ok(v >= spec.min && v <= spec.max, `${d.type}.${k}`);
    }
    const n = await d.create(fakeAudioContext(), d.defaults);
    assert.ok(n.input && n.output);
    n.dispose();
  }
});

test("clarity: speech band, presence lift, gentle compression; set() glides the same bands", async () => {
  const p = clarity.def.defaults, r = eqResponse(clarityBands(p), [40, 1000, p.presence, 16000], SR);
  assert.ok(r[0] < -20, `40 Hz ${r[0]}`);
  assert.ok(Math.abs(r[1]) < 2, `1 kHz ${r[1]}`);
  assert.ok(r[2] > 2.5, `presence ${r[2]}`);
  assert.ok(r[3] < -6, `16 kHz ${r[3]}`);
  const flat = eqResponse(clarityBands({ ...p, amount: 0 }), [p.presence], SR);
  assert.ok(Math.abs(flat[0]) < 0.6, "amount 0: no presence lift");
  assert.deepEqual(clarityDynamics(0), { threshold: -18, ratio: 1, makeup: 0 });
  const ctx = fakeAudioContext(), n = await clarity.def.create(ctx, p);
  const bq = ctx.nodes("Biquad"), comp = ctx.nodes("DynamicsCompressor")[0];
  assert.deepEqual(bq.map((b) => b.type), ["highpass", "highpass", "peaking", "peaking", "lowpass"]);
  assert.ok(Math.abs(bq[3].gain.value - 3.6) < 1e-9 && Math.abs(bq[3].frequency.value - 2800) < 1e-9);
  assert.equal(comp.threshold.value, clarityDynamics(0.6).threshold);
  n.set({ ...p, amount: 1, presence: 3500 }, 0.05);
  assert.equal(ctx.nodes("Biquad").length, 5, "same band shapes: glides in place");
  assert.ok(Math.abs(bq[3].gain.value - 6) < 1e-9 && bq[3].frequency.value === 3500);
  assert.equal(comp.ratio.value, 3.5);
  // input → … → compressor → make-up gain → output
  const edges = ctx.edges(), out = n.output;
  assert.ok(edges.some(([a, b]) => a === comp.id && b === out.id));
  n.dispose();
});

test("mono: matrix per mode with balance, wired as a 2×2 of gains", async () => {
  assert.deepEqual(monoMatrix("stereo"), [1, 0, 0, 1]);
  assert.deepEqual(monoMatrix("mono"), [0.5, 0.5, 0.5, 0.5]);
  assert.deepEqual(monoMatrix("left-only"), [0.5, 0.5, 0, 0]);
  assert.deepEqual(monoMatrix("right-only"), [0, 0, 0.5, 0.5]);
  assert.deepEqual(monoMatrix("swap"), [0, 1, 1, 0]);
  assert.deepEqual(monoMatrix("mono", 0.5), [0.25, 0.25, 0.5, 0.5]);
  assert.deepEqual(monoMatrix("stereo", -1), [1, 0, 0, 0]);
  // a signal only on the left reaches both ears in mono, only the right ear in swap
  const apply = (m, L, R) => [m[0] * L + m[1] * R, m[2] * L + m[3] * R];
  assert.deepEqual(apply(monoMatrix("mono"), 1, 0), [0.5, 0.5]);
  assert.deepEqual(apply(monoMatrix("swap"), 1, 0), [0, 1]);
  assert.deepEqual(apply(monoMatrix("right-only"), 1, 0.2), [0, 0.6]);
  const ctx = fakeAudioContext(), n = await mono.def.create(ctx, mono.def.defaults);
  const split = ctx.nodes("Splitter")[0], merge = ctx.nodes("Merger")[0], gains = ctx.nodes("Gain").slice(1);
  assert.equal(n.output, merge);
  assert.equal(gains.length, 4);
  assert.deepEqual(gains.map((g) => g.gain.value), [0.5, 0.5, 0.5, 0.5]);
  assert.deepEqual([...split.out].map((e) => e.output), [0, 1, 0, 1]);
  assert.deepEqual(gains.map((g) => [...g.out][0].input), [0, 0, 1, 1]);
  n.set({ mode: "swap", balance: 0 });
  assert.deepEqual(gains.map((g) => g.gain.value), [0, 1, 1, 0]);
  assert.ok(mono.def.identity({ mode: "stereo", balance: 0 }) && !mono.def.identity(mono.def.defaults));
  n.dispose();
});

test("ear safety: the ceiling is never exceeded, long-term loudness is capped, quiet sound untouched", async () => {
  const p = earSafety.def.defaults, { ceiling, cap } = earSafetyLevels(p);
  assert.equal(ceiling, -15); assert.equal(cap, -25);
  const lim = 10 ** (ceiling / 20) + 1e-6;
  const { run, ctx, node } = await processor(earSafety);
  const w = ctx.nodes("Worklet")[0];
  assert.equal(w.name, "m-ear-safety");
  node.set({ ...p, maxLevel: 90 });
  assert.equal(w.port.sent.at(-1).maxLevel, 90);
  assert.equal(node.read().ceiling, -10);
  // loud noise (beyond full scale) with bursts and a sine: never above the ceiling
  const x = noise(1.6, 12, 3), y = noise(1.2, 12, 9);
  for (let i = 0; i < x.length; i += SR) for (let j = 0; j < 2000; j++) x[i + j] *= 3;
  for (let i = 0; i < y.length; i++) y[i] += 0.8 * Math.sin(2 * Math.PI * 997 * i / SR);
  const [L, R] = run([x, y]);
  assert.ok(peak(L) <= lim && peak(R) <= lim, `peak ${20 * Math.log10(Math.max(peak(L), peak(R)))} dBFS`);
  // after the slow cap settles, the momentary loudness stays near the cap
  const m = lufsMeter(SR);
  m.push(L.subarray(SR * 9), R.subarray(SR * 9));
  assert.ok(m.momentary() <= cap + 1.5, `momentary ${m.momentary()} LUFS, cap ${cap}`);
  // a quiet sine (well under both limits) passes unchanged after the 5 ms look-ahead (+3 samples)
  const q = await processor(earSafety), s = new Float32Array(SR * 2);
  for (let i = 0; i < s.length; i++) s[i] = 0.02 * Math.sin(2 * Math.PI * 440 * i / SR);
  const [o] = q.run([s, s]), D = Math.round(0.005 * SR) + 3;
  for (let i = SR; i < SR + 500; i++) assert.ok(Math.abs(o[i] - s[i - D]) < 1e-5, `sample ${i}`);
  // the DSP alone, mono in → two outputs, gain ≤ 0
  const st = {}, outs = [new Float32Array(128), new Float32Array(128)];
  const h = { envCoef: (t, sr) => (t > 0 ? Math.exp(-1 / (t * sr)) : 0), peakLevel() {}, follow() {}, applyGain() {} };
  const { limiterDsp } = await import("./limiter.ts");
  assert.ok(earSafetyDsp([noise(1, 128 / SR)], outs, 128, p, st, SR, { ...h, limiterDsp, lufsMeter }) <= 0);
});
