// Repair effects: graphs on the fake AudioContext, then reference sounds (clicks, crackle, hum, clipping) through the
// exact processor source the browser loads, or through the native filters' own formulas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { audioEffectDef, dbToGain } from "../effect.ts";
import { arFit, arInterp, blockRun, REPAIR_BLOCK } from "../ar.ts";
import { declick, clickRepairDsp } from "./declick.ts";
import { decrackle } from "./decrackle.ts";
import { declip } from "./declip.ts";
import { hum, humBands } from "./hum.ts";
import { biquadCoefs } from "./eq.ts";

const SR = 48000, LAT = 2 * REPAIR_BLOCK;
const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
const sine = (f, a, secs, phase = 0) => Float32Array.from({ length: Math.round(secs * SR) }, (_, i) => a * Math.sin(2 * Math.PI * f * i / SR + phase));
const noise = (a, n, seed = 1) => { let s = seed; return Float32Array.from({ length: n }, () => { s = (s * 1664525 + 1013904223) >>> 0; return a * (s / 2 ** 32 * 2 - 1); }); };
const add = (...xs) => { const o = new Float32Array(xs[0].length); for (const x of xs) for (let i = 0; i < o.length; i++) o[i] += x[i]; return o; };
/** RMS of (y delayed by lat) − ref over [from, to). */
const err = (y, ref, lat, from, to) => { let s = 0; for (let i = from; i < to; i++) { const d = y[i + lat] - ref[i]; s += d * d; } return Math.sqrt(s / (to - from)); };
const music = (secs) => add(sine(220, 0.25, secs), sine(660, 0.1, secs, 1), sine(1300, 0.05, secs, 2), noise(0.001, Math.round(secs * SR), 5));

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
  return { ctx, node, proc, run, sent: proc.port.sent };
}

test("repair worklets: graph, options and set(); declip adds a headroom gain after the worklet", async () => {
  for (const fx of [declick, decrackle, declip]) {
    assert.equal(audioEffectDef(fx.def.type), fx.def);
    assert.equal(fx.def.group, "repair");
    const ctx = fakeAudioContext();
    const n = await fx.def.create(ctx, fx.def.defaults);
    const w = ctx.nodes("Worklet")[0];
    assert.equal(w.name, `m-${fx.def.type}`);
    assert.equal(n.input, w);
    assert.deepEqual(w.options.processorOptions.p, fx.def.defaults);
    const changed = { ...fx.def.defaults, [Object.keys(fx.def.defaults)[1]]: 0.3 };
    n.set(changed);
    assert.deepEqual(w.port.sent.at(-1), changed);
    for (const [k, v] of Object.entries(fx.def.defaults)) {
      const spec = fx.def.params[k];
      if (typeof v === "number" && spec && "min" in spec) assert.ok(v >= spec.min && v <= spec.max, `${fx.def.type}.${k} in range`);
    }
    if (fx === declip) {
      const g = ctx.nodes("Gain")[0];
      assert.equal(n.output, g);
      assert.ok(ctx.edges().some(([a, b]) => a === w.id && b === g.id));
      assert.ok(Math.abs(g.gain.value - dbToGain(-3)) < 1e-9);
      n.set({ ...fx.def.defaults, headroom: 6 });
      assert.ok(Math.abs(g.gain.value - dbToGain(-6)) < 1e-9);
    } else assert.equal(n.output, w);
    n.dispose();
  }
});

test("AR tools: Levinson fits a resonance; interpolation restores a gap in a sine; blockRun delays by 2·B", () => {
  const x = sine(1000, 0.5, 0.1), a = new Float64Array(9), r = new Float64Array(9), t = new Float64Array(9);
  arFit(x, 0, x.length, 8, a, r, t);
  let e = 0;
  for (let n = 8; n < x.length; n++) { let p = 0; for (let k = 1; k <= 8; k++) p += a[k] * x[n - k]; e = Math.max(e, Math.abs(x[n] - p)); }
  assert.ok(e < 1e-3, `prediction error ${e}`);
  const y = x.slice(); y.fill(0, 2000, 2040);
  arInterp(y, 2000, 2040, 8, a, new Float64Array(40), new Float64Array(40));
  let g = 0; for (let i = 2000; i < 2040; i++) g = Math.max(g, Math.abs(y[i] - x[i]));
  assert.ok(g < 4e-3, `gap error ${g}`); // 40 samples of a 0.5 sine restored within 1 %
  const B = 256, inp = noise(0.5, 5000, 3), out = new Float32Array(5000), st = {};
  for (let s = 0; s < 5000; s += 128) blockRun([inp.subarray(s, s + 128)], [out.subarray(s, s + 128)], Math.min(128, 5000 - s), st, B, () => {});
  for (let i = 2 * B; i < 5000; i++) assert.equal(out[i], inp[i - 2 * B]);
});

test("declick: injected clicks removed (error vs clean ≥ 15 dB lower); clean sound passes untouched", async () => {
  const clean = music(1.5), x = clean.slice();
  let s = 77;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
  for (let k = 0; k < 25; k++) {
    const at = Math.round(0.1 * SR + rnd() * 1.2 * SR), w = 1 + Math.floor(rnd() * 6), amp = (rnd() < 0.5 ? -1 : 1) * (0.3 + 0.3 * rnd());
    for (let i = 0; i < w; i++) x[at + i] += amp * (1 - i / (w + 1));
  }
  const a = await processor(declick);
  const [y] = a.run([x, x]);
  const before = err(x, clean, 0, 2000, x.length - LAT), after = err(y, clean, LAT, 2000, x.length - LAT);
  assert.ok(db(before) - db(after) >= 15, `error ${db(before).toFixed(1)} → ${db(after).toFixed(1)} dB`);
  assert.ok(a.sent.some((m) => m > 0), "repaired samples reported");
  const b = await processor(declick);
  const [yc] = b.run([clean, clean]);
  assert.ok(db(err(yc, clean, LAT, 2000, clean.length - LAT)) < -60, `clean: ${db(err(yc, clean, LAT, 2000, clean.length - LAT)).toFixed(1)} dB`);
  // the core directly: a lone spike in a sine is found and replaced
  const buf = sine(440, 0.5, 3 * 512 / SR), ref = buf.slice(); buf[700] += 0.8;
  const n = clickRepairDsp(buf, 512, declick.def.defaults, {}, SR, { arFit, arInterp });
  assert.ok(n >= 1 && Math.abs(buf[700] - ref[700]) < 0.01, `repaired ${n}, left ${buf[700] - ref[700]}`);
});

test("decrackle: dense small crackle reduced ≥ 6 dB", async () => {
  const clean = music(1), x = clean.slice();
  let s = 5;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
  for (let k = 0; k < 300; k++) { const at = Math.round(0.05 * SR + rnd() * 0.9 * SR); x[at] += (rnd() < 0.5 ? -1 : 1) * (0.03 + 0.05 * rnd()); }
  const a = await processor(decrackle);
  const [y] = a.run([x, x]);
  const before = err(x, clean, 0, 2000, x.length - LAT), after = err(y, clean, LAT, 2000, x.length - LAT);
  assert.ok(db(before) - db(after) >= 6, `error ${db(before).toFixed(1)} → ${db(after).toFixed(1)} dB`);
});

test("declip: a clipped sine is redrawn (error ≥ 10 dB lower), automatic and with a threshold", async () => {
  const clean = add(sine(441, 1, 1), sine(1323, 0.05, 1, 0.5)), clip = clean.map((v) => Math.max(-0.7, Math.min(0.7, v)));
  const before = err(clip, clean, 0, 2000, clean.length - LAT);
  for (const p of [{ auto: true }, { auto: false, threshold: 20 * Math.log10(0.69) }]) {
    const a = await processor(declip, p);
    const [y] = a.run([clip, clip]);
    const after = err(y, clean, LAT, 2000, clean.length - LAT);
    assert.ok(db(before) - db(after) >= 10, `${JSON.stringify(p)}: error ${db(before).toFixed(1)} → ${db(after).toFixed(1)} dB`);
  }
  // unclipped sound passes unchanged
  const b = await processor(declip);
  const q = sine(441, 0.5, 0.5), [yq] = b.run([q, q]);
  assert.ok(err(yq, q, LAT, 2000, q.length - LAT) < 1e-7);
});

test("hum: notches at the mains harmonics (≥ 30 dB down at 50/100/150 Hz), 1 kHz kept; 60 Hz and harmonic count", () => {
  assert.equal(hum.def.group, "repair");
  const ctx = fakeAudioContext(), n = hum.def.create(ctx, { mains: "50", harmonics: 4, q: 30 });
  const fs = ctx.nodes("Biquad");
  assert.deepEqual(fs.map((f) => [f.type, f.frequency.value, f.Q.value]), [50, 100, 150, 200].map((f) => ["notch", f, 30]));
  assert.ok(ctx.edges().some(([a, b]) => a === n.input.id && b === fs[0].id));
  // run the filters' own difference equations over 50 + 100 + 150 Hz + 1 kHz
  const secs = 3, x = add(sine(50, 0.3, secs), sine(100, 0.2, secs), sine(150, 0.1, secs), sine(1000, 0.2, secs));
  let y = x;
  for (const f of fs) {
    const [b0, b1, b2, a1, a2] = biquadCoefs("notch", f.frequency.value, 0, f.Q.value, SR, new Float64Array(5)), o = new Float32Array(y.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; }
    y = o;
  }
  const amp = (s, f) => { let c = 0, q = 0; for (let i = 2 * SR; i < 3 * SR; i++) { c += s[i] * Math.cos(2 * Math.PI * f * i / SR); q += s[i] * Math.sin(2 * Math.PI * f * i / SR); } return 2 * Math.hypot(c, q) / SR; };
  for (const f of [50, 100, 150]) assert.ok(db(amp(y, f) / amp(x, f)) <= -30, `${f} Hz: ${db(amp(y, f) / amp(x, f)).toFixed(1)} dB`);
  assert.ok(Math.abs(db(amp(y, 1000) / amp(x, 1000))) < 0.1, "1 kHz kept");
  // 60 Hz, 6 harmonics: a new series crossfades in
  n.set({ mains: "60", harmonics: 6, q: 30 }, 0.05);
  const now = ctx.nodes("Biquad").slice(4);
  assert.deepEqual(now.map((f) => f.frequency.value), [60, 120, 180, 240, 300, 360]);
  assert.deepEqual(humBands({ mains: "50", harmonics: 12, q: 30 }).bands.length, 8, "at most 8 harmonics");
  n.dispose();
});
