// Dynamics effects: graphs on the fake AudioContext, then reference sounds through the exact processor source the
// browser loads (captured from the blob, run in a stand-in AudioWorkletGlobalScope).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { envelope } from "./envelope.ts";
import { gate, gateDsp } from "./gate.ts";
import { expander } from "./expander.ts";
import { limiter, limiterDsp } from "./limiter.ts";
import { deesser } from "./deesser.ts";
import { loudness, lufsMeter, LOUDNESS_TARGETS } from "./loudness.ts";
import { dcOffset, dcCoefs } from "./dc-offset.ts";

const SR = 48000;
const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
const sine = (f, dBFS, secs, sr = SR, phase = 0) => { const n = Math.round(secs * sr), a = 10 ** (dBFS / 20), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = a * Math.sin(2 * Math.PI * f * i / sr + phase); return x; };
const concat = (...xs) => { const o = new Float32Array(xs.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of xs) { o.set(x, k); k += x.length; } return o; };
const noise = (dBFS, secs, seed = 1) => { let s = seed; const n = Math.round(secs * SR), a = 10 ** (dBFS / 20), x = new Float32Array(n); for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; x[i] = a * (s / 2 ** 32 * 2 - 1); } return x; };
const peak = (x, from = 0, to = x.length) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, Math.abs(x[i])); return m; };
const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)); };

/** Build an effect on the fake context and run the processor source it loaded over whole signals. */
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
  const send = (p) => proc.port.onmessage({ data: { ...fx.def.defaults, ...p } });
  return { ctx, node, proc, run, send, sent: proc.port.sent };
}

test("worklet dynamics: graph, options and set()", async () => {
  for (const fx of [gate, expander, limiter, deesser, loudness]) {
    const ctx = fakeAudioContext();
    const n = await fx.def.create(ctx, fx.def.defaults);
    const w = ctx.nodes("Worklet")[0];
    assert.ok(w, fx.def.type);
    assert.equal(w.name, `m-${fx.def.type}`);
    assert.equal(n.input, w); assert.equal(n.output, w);
    assert.deepEqual(w.options.processorOptions.p, fx.def.defaults);
    const changed = { ...fx.def.defaults, [Object.keys(fx.def.defaults)[0]]: -6 };
    n.set(changed);
    assert.deepEqual(w.port.sent.at(-1), changed);
    for (const [k, v] of Object.entries(fx.def.defaults)) {
      const spec = fx.def.params[k];
      if (typeof v === "number" && spec && "min" in spec) assert.ok(v >= spec.min && v <= spec.max, `${fx.def.type}.${k} in range`);
    }
    n.dispose();
  }
});

test("envelope: follow reaches 1 − 1/e after the attack time and falls with the release", () => {
  const n = 4800, lv = new Float32Array(n).fill(1), st = new Float64Array(1);
  envelope.follow(lv, n, envelope.envCoef(0.01, SR), envelope.envCoef(0.05, SR), st, 0);
  assert.ok(Math.abs(lv[479] - (1 - Math.exp(-1))) < 0.01);
  const z = new Float32Array(2400);
  envelope.follow(z, 2400, envelope.envCoef(0.01, SR), envelope.envCoef(0.05, SR), st, 0);
  assert.ok(Math.abs(z[2399] / lv[n - 1] - Math.exp(-1)) < 0.01);
  const lvl = new Float32Array(3);
  envelope.peakLevel([Float32Array.of(0.1, -0.5, 0), Float32Array.of(-0.3, 0.2, 0)], lvl, 3);
  assert.deepEqual([...lvl].map((x) => +x.toFixed(3)), [0.3, 0.5, 0]);
});

test("gate: passes the loud part, silences the noise after hold + release, hysteresis keeps it open", async () => {
  const { run } = await processor(gate, { threshold: -50, range: -80, hold: 0.05, release: 0.05, hysteresis: 4 });
  const x = concat(sine(1000, -20, 0.5), noise(-70, 0.5));
  const [y] = run([x, x]);
  assert.ok(Math.abs(db(rms(y, 4800, 24000)) - db(rms(x, 4800, 24000))) < 0.05, "open: unchanged");
  assert.ok(db(peak(y, 24000 + 14400)) < -130, `closed: ${db(peak(y, 24000 + 14400))} dBFS`);
  // closed, a −52 dBFS tone (between close −54 and open −50) stays closed…
  const c = await processor(gate, { threshold: -50, hysteresis: 4 });
  const q = sine(1000, -52, 0.3);
  assert.ok(db(peak(c.run([q, q])[0], 4800)) < -120);
  // …but after a loud tone it keeps the gate open
  const o = await processor(gate, { threshold: -50, hysteresis: 4, hold: 0.02 });
  const lq = concat(sine(1000, -20, 0.2), sine(1000, -52, 0.5, SR, 2 * Math.PI * 1000 * 0.2));
  const [oy] = o.run([lq, lq]);
  assert.ok(Math.abs(db(peak(oy, 9600 + 9600)) - -52) < 0.5, "hysteresis holds it open");
  // the DSP core directly: closed on silence
  const out = [new Float32Array(128), new Float32Array(128)];
  const r = gateDsp([new Float32Array(128), new Float32Array(128)], out, 128, gate.def.defaults, {}, SR, envelope);
  assert.ok(r <= -79);
});

test("expander: −20 dB under the threshold becomes −40 dB at 2:1, above it untouched", async () => {
  const { run } = await processor(expander, { threshold: -40, ratio: 2, range: -60 });
  const lo = sine(1000, -60, 0.5), hi = sine(1000, -20, 0.5);
  const [yl] = run([lo, lo]);
  assert.ok(Math.abs(db(peak(yl, 12000)) - -80) < 1, `quiet: ${db(peak(yl, 12000))}`);
  const e = await processor(expander, { threshold: -40, ratio: 2, range: -60 });
  const [yh] = e.run([hi, hi]);
  assert.ok(Math.abs(db(peak(yh, 12000)) - -20) < 0.05);
  // the range caps it
  const r = await processor(expander, { threshold: -40, ratio: 4, range: -12 });
  const [yr] = r.run([lo, lo]);
  assert.ok(Math.abs(db(peak(yr, 12000)) - -72) < 0.5);
});

test("limiter: a +12 dB sine burst never exceeds the ceiling; quiet sound passes delayed and untouched", async () => {
  for (const truePeak of [false, true]) {
    const { run, sent } = await processor(limiter, { ceiling: -1, release: 0.05, lookahead: 5, truePeak });
    const x = concat(new Float32Array(4800), sine(997, 12, 0.3), new Float32Array(9600), sine(3000, 12, 0.05), new Float32Array(4800));
    const [y, y2] = run([x, x]);
    const ceil = 10 ** (-1 / 20);
    assert.ok(peak(y) <= ceil + 1e-6 && peak(y2) <= ceil + 1e-6, `peak ${db(peak(y))} dBFS`);
    // the burst is brought to the ceiling (not crushed)
    assert.ok(db(peak(y, 4800 + 2400, 4800 + 14400)) > -1.5);
    assert.ok(Math.min(...sent) < -12, `reduction reported: ${Math.min(...sent)}`);
  }
  const { run } = await processor(limiter, { ceiling: -1, lookahead: 5 });
  const q = sine(440, -20, 0.2), [y] = run([q, q]), L = 240 + 3;
  let err = 0;
  for (let i = L; i < q.length; i++) err = Math.max(err, Math.abs(y[i] - q[i - L]));
  assert.ok(err < 1e-6, `latency ${L} samples, error ${err}`);
});

test("limiter: the true-peak estimate catches inter-sample peaks", () => {
  // fs/4 at 45°: samples at ±0.707 though the wave peaks at 1.0
  const sr = 44100, x = sine(sr / 4, 0, 0.1, sr, Math.PI / 4), p = { ceiling: -1, release: 0.05, lookahead: 2, truePeak: false };
  const out = (tp) => {
    const st = {}, y = new Float32Array(x.length);
    for (let s = 0; s < x.length; s += 128) {
      const e = Math.min(x.length, s + 128);
      limiterDsp([x.subarray(s, e)], [y.subarray(s, e)], e - s, { ...p, truePeak: tp }, st, sr, envelope);
    }
    return peak(y, 2000);
  };
  assert.ok(Math.abs(out(false) - Math.SQRT1_2) < 1e-3, "sample peak: untouched");
  assert.ok(out(true) < 0.66, `true peak: ${out(true)}`);
});

test("de-esser: loud 9 kHz pulled down, 300 Hz untouched, listen solos the band", async () => {
  const p = { frequency: 6000, threshold: -30, range: 12 };
  const s = sine(9000, -10, 0.5), v = sine(300, -10, 0.5);
  const a = await processor(deesser, p);
  const [ys] = a.run([s, s]);
  // the band (−0.8 dB at 9 kHz) is cut by the 12 dB range; the low band's share there stays
  const cut = db(rms(s, 12000)) - db(rms(ys, 12000));
  assert.ok(cut > 6 && cut < 12.5, `9 kHz cut ${cut.toFixed(2)} dB`);
  assert.ok(Math.min(...a.sent) <= -11.5);
  const b = await processor(deesser, p);
  const [yv] = b.run([v, v]);
  assert.ok(Math.abs(db(rms(yv, 12000)) - db(rms(v, 12000))) < 0.05, "300 Hz untouched");
  const c = await processor(deesser, { ...p, listen: true });
  const [yl] = c.run([v, v]);
  assert.ok(db(rms(yl, 12000)) - db(rms(v, 12000)) < -60, "listen: only the band");
});

test("lufsMeter: BS.1770 reference levels, gating, range and true peak", () => {
  // 997 Hz at −20 dBFS peak: both channels → −20.0 LUFS; one channel → −23.0 LUFS (−3.01 dB, the spec's relation)
  const x = sine(997, -20, 5), silent = new Float32Array(x.length);
  const st = lufsMeter(SR); st.push(x, x);
  assert.ok(Math.abs(st.integrated() - -20) < 0.3, `stereo ${st.integrated()}`);
  assert.ok(Math.abs(st.momentary() - -20) < 0.3 && Math.abs(st.shortTerm() - -20) < 0.3);
  assert.ok(Math.abs(st.truePeak() - -20) < 0.2, `true peak ${st.truePeak()}`);
  const mono = lufsMeter(SR); mono.push(x, silent);
  assert.ok(Math.abs(mono.integrated() - -23) < 0.3, `left only ${mono.integrated()}`);
  const m1 = lufsMeter(SR); m1.push(x);
  assert.ok(Math.abs(m1.integrated() - -23) < 0.3, "mono input = one channel");
  // at 44.1 kHz too (the K-filter is designed per rate)
  const x44 = sine(997, -23, 4, 44100), m44 = lufsMeter(44100); m44.push(x44, x44);
  assert.ok(Math.abs(m44.integrated() - -23) < 0.3, `44.1 kHz ${m44.integrated()}`);
  // silence and a part 20 LU lower are gated out of the integrated value
  const g = lufsMeter(SR), loud = sine(997, -20, 5), quiet = sine(997, -40, 5);
  g.push(loud, loud); g.push(quiet, quiet); g.push(new Float32Array(SR * 2), new Float32Array(SR * 2));
  assert.ok(Math.abs(g.integrated() - -20) < 0.3, `gated ${g.integrated()}`);
  // EBU Tech 3342 case: 20 s at −20 then 20 s at −30 → LRA 10 LU
  const r = lufsMeter(SR), a = sine(997, -20, 20), b = sine(997, -30, 20);
  r.push(a, a); r.push(b, b);
  assert.ok(Math.abs(r.range() - 10) < 1, `LRA ${r.range()}`);
  assert.equal(lufsMeter(SR).integrated(), -Infinity);
});

test("loudness: glides the gain to the target, capped by maxGain; read() reports it", async () => {
  const x = sine(997, -30, 20);
  const a = await processor(loudness, { target: -14, maxGain: 24, speed: 1 });
  const [y, y2] = a.run([x, x]);
  const out = lufsMeter(SR); out.push(y.subarray(17 * SR), y2.subarray(17 * SR));
  assert.ok(Math.abs(out.integrated() - -14) < 0.5, `output ${out.integrated()} LUFS`);
  const last = a.sent.at(-1);
  assert.ok(Math.abs(last.gain - 16) < 0.5 && Math.abs(last.integrated - -30) < 0.3, JSON.stringify(last));
  const b = await processor(loudness, { target: -14, maxGain: 6, speed: 1 });
  b.run([x, x]);
  assert.ok(Math.abs(b.sent.at(-1).gain - 6) < 0.1, "capped at maxGain");
  assert.ok(LOUDNESS_TARGETS.some((t) => t.lufs === -23) && LOUDNESS_TARGETS.every((t) => t.label && t.lufs < 0));
  const ctx = fakeAudioContext(), n = await loudness.def.create(ctx, loudness.def.defaults);
  const w = ctx.nodes("Worklet")[0];
  w.port.onmessage({ data: { integrated: -18, momentary: -17, shortTerm: -18, gain: 4 } });
  assert.deepEqual(n.read(), { integrated: -18, momentary: -17, shortTerm: -18, gain: 4 });
});

test("dc-offset: an IIR high-pass between input and output; removes DC, keeps 1 kHz; set() crossfades a new one", async () => {
  const ctx = fakeAudioContext(), n = dcOffset.def.create(ctx, dcOffset.def.defaults);
  const iir = ctx.nodes("IIR")[0];
  assert.ok(ctx.edges().some(([a, b]) => a === n.input.id && b === iir.id));
  const c = dcCoefs(7, SR);
  assert.deepEqual(iir.feedforward, c.feedforward); assert.deepEqual(iir.feedback, c.feedback);
  n.set({ frequency: 9 }, 0.01);
  assert.equal(ctx.nodes("IIR").length, 2);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(ctx.nodes("IIR")[0].out.size, 0, "old filter dropped");
  n.dispose();
  // the difference equation on DC + 1 kHz
  const x = sine(1000, -20, 2).map((v) => v + 0.3), y = new Float32Array(x.length);
  const [b0, b1] = c.feedforward, a1 = c.feedback[1];
  let px = 0, py = 0;
  for (let i = 0; i < x.length; i++) { y[i] = b0 * x[i] + b1 * px - a1 * py; px = x[i]; py = y[i]; }
  let mean = 0; for (let i = SR; i < 2 * SR; i++) mean += y[i]; mean /= SR;
  assert.ok(Math.abs(mean) < 1e-3, `DC left ${mean}`);
  assert.ok(Math.abs(db(peak(y, SR)) - -20) < 0.05);
});
