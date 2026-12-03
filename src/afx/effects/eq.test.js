// EQ and dynamic EQ: graphs on the fake AudioContext, eqResponse against known values, and reference sounds through
// the dynamic EQ's exact processor source (captured from the blob, run in a stand-in AudioWorkletGlobalScope).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { eq, eqResponse, biquadCoefs, EQ_PRESETS } from "./eq.ts";
import { dynamicEq, dynEqDsp } from "./dynamic-eq.ts";
import { envelope } from "./envelope.ts";

const SR = 48000;
const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
const sine = (f, dBFS, secs, sr = SR) => { const n = Math.round(secs * sr), a = 10 ** (dBFS / 20), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = a * Math.sin(2 * Math.PI * f * i / sr); return x; };
const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b}`);

test("eqResponse: known values of each band shape", () => {
  const at = (b, f) => eqResponse([b], [f], SR)[0];
  near(at({ type: "peaking", freq: 1000, gain: 6, q: 1 }, 1000), 6, 1e-4, "peak centre");
  near(at({ type: "peaking", freq: 1000, gain: -9, q: 2 }, 1000), -9, 1e-4);
  assert.ok(Math.abs(at({ type: "peaking", freq: 1000, gain: 6, q: 1 }, 50)) < 0.1, "far from a peak: flat");
  near(at({ type: "lowshelf", freq: 200, gain: 6, q: 0.7 }, 5), 6, 0.01, "low shelf at DC");
  near(at({ type: "lowshelf", freq: 200, gain: 6, q: 0.7 }, 200), 3, 0.05, "low shelf: half gain at its frequency");
  near(at({ type: "highshelf", freq: 5000, gain: -4, q: 0.7 }, 23999), -4, 0.01, "high shelf at Nyquist");
  near(at({ type: "lowpass", freq: 1000, gain: 0, q: Math.SQRT1_2 }, 1000), -3.0103, 0.01, "Butterworth −3 dB");
  near(at({ type: "highpass", freq: 100, gain: 0, q: Math.SQRT1_2 }, 100), -3.0103, 0.01);
  near(at({ type: "bandpass", freq: 2000, gain: 0, q: 3 }, 2000), 0, 1e-4, "band-pass: 0 dB at centre");
  assert.ok(at({ type: "notch", freq: 60, gain: 0, q: 10 }, 60) < -80, "notch");
  near(at({ type: "lowpass", freq: 1000, gain: 0, q: Math.SQRT1_2 }, 100), 0, 0.01);
  // bands add up, off bands do not count
  const two = eqResponse([{ type: "peaking", freq: 1000, gain: 6, q: 1 }, { type: "peaking", freq: 1000, gain: 3, q: 1 }, { type: "lowshelf", freq: 100, gain: 12, q: 1, on: false }], [1000], SR);
  near(two[0], 9, 1e-4, "sum");
  // the coefficients run as a filter give the same gain (a 1 kHz sine through a +6 dB peak)
  const k = biquadCoefs("peaking", 1000, 6, 1, SR, new Float64Array(5)), x = sine(1000, -20, 0.5), y = new Float32Array(x.length);
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) { const o = k[0] * x[i] + z1; z1 = k[1] * x[i] - k[3] * o + z2; z2 = k[2] * x[i] - k[4] * o; y[i] = o; }
  near(db(rms(y, 12000)) - db(rms(x, 12000)), 6, 0.02, "filtered sine");
});

test("eq: biquads in series between input and output; set() glides in place, a new band list crossfades", async () => {
  const ctx = fakeAudioContext();
  const p = { bands: [{ type: "highpass", freq: 80, gain: 0, q: 0.7071 }, { type: "peaking", freq: 1000, gain: 4, q: 1.5 }, { type: "highshelf", freq: 8000, gain: -2, q: 0.7 }], output: -3 };
  const n = eq.def.create(ctx, p);
  const bq = ctx.nodes("Biquad");
  assert.deepEqual(bq.map((b) => b.type), ["highpass", "peaking", "highshelf"]);
  const edges = ctx.edges().map((e) => e.join(">"));
  assert.ok(edges.includes(`${n.input.id}>${bq[0].id}`) && edges.includes(`${bq[0].id}>${bq[1].id}`) && edges.includes(`${bq[1].id}>${bq[2].id}`));
  near(bq[0].Q.value, 20 * Math.log10(0.7071), 1e-6, "high-pass Q in dB");
  assert.equal(bq[1].Q.value, 1.5); assert.equal(bq[1].gain.value, 4); assert.equal(bq[2].gain.value, -2);
  near(n.output.gain.value, 10 ** (-3 / 20), 1e-9);
  // same shape: values move in place
  n.set({ ...p, bands: p.bands.map((b, i) => (i === 1 ? { ...b, gain: -6, freq: 2000 } : b)), output: 0 }, 0.05);
  assert.equal(ctx.nodes("Biquad").length, 3);
  assert.equal(bq[1].gain.value, -6); assert.equal(bq[1].frequency.value, 2000);
  assert.equal(bq[1].gain.events.at(-1)[0], "target", "glides");
  // one band more: a new series fades in, the old one fades out and is dropped
  n.set({ bands: [...p.bands, { type: "notch", freq: 50, gain: 0, q: 8 }], output: 0 }, 0.01);
  const all = ctx.nodes("Biquad");
  assert.equal(all.length, 7);
  assert.equal(all.at(-1).type, "notch");
  const fadeOf = (f) => [...f.out][0].to;
  assert.equal(fadeOf(all.at(-1)).gain.value, 1, "new series faded in");
  assert.equal(fadeOf(bq[2]).gain.value, 0, "old series faded out");
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(bq[0].out.size, 0, "old series disconnected");
  assert.ok(!ctx.edges().some(([a, b]) => a === n.input.id && b === bq[0].id));
  // a band switched off leaves the series
  n.set({ bands: [{ ...p.bands[0], on: false }, p.bands[1]], output: 0 });
  assert.equal(ctx.nodes("Biquad").at(-1).type, "peaking");
  n.dispose();
  // identity and defaults
  assert.equal(eq.def.identity(eq.def.defaults), true);
  assert.equal(eq.def.identity({ bands: [{ type: "highpass", freq: 30, gain: 0, q: 0.7 }], output: 0 }), false);
});

test("EQ_PRESETS: eight named presets with sane bands", () => {
  assert.equal(EQ_PRESETS.length, 8);
  assert.equal(new Set(EQ_PRESETS.map((p) => p.name)).size, 8);
  for (const p of EQ_PRESETS) {
    // tasteful: within ±10 dB over the voice / music band (high-passes may cut the sub-bass below)
    const r = eqResponse(p.bands, [150, 300, 1000, 3000, 10000], SR);
    for (const v of r) assert.ok(Math.abs(v) < 10, `${p.name}: ${v}`);
    for (const b of p.bands) assert.ok(b.freq > 10 && b.freq < 20000 && b.q > 0);
  }
  assert.ok(eqResponse(EQ_PRESETS[0].bands, [100, 1000, 10000], SR).every((v) => Math.abs(v) < 1e-6), "Flat is flat");
});

/** Build an effect on the fake context and run the processor source it loaded over whole signals. */
async function processor(fx, params = {}, sr = SR) {
  const ctx = fakeAudioContext({ sampleRate: sr });
  let blob;
  const orig = URL.createObjectURL;
  URL.createObjectURL = (b) => { blob = b; return orig(b); };
  try { await fx.def.create(ctx, { ...fx.def.defaults, ...params }); } finally { URL.createObjectURL = orig; }
  const src = await blob.text();
  let K;
  class AudioWorkletProcessor { constructor() { const sent = []; this.port = { sent, postMessage: (m) => sent.push(m), onmessage: null }; } }
  new Function("registerProcessor", "AudioWorkletProcessor", "sampleRate", src)((_, k) => { K = k; }, AudioWorkletProcessor, sr);
  const proc = new K({ processorOptions: { p: { ...fx.def.defaults, ...params } } });
  const run = (inputs) => {
    const len = inputs[0].length, outs = [new Float32Array(len), new Float32Array(len)];
    for (let s = 0; s < len; s += 128) {
      const e = Math.min(len, s + 128);
      proc.process([inputs.map((x) => x.subarray(s, e))], [outs.map((y) => y.subarray(s, e))], {});
    }
    return outs;
  };
  return { run, sent: proc.port.sent };
}

test("dynamic-eq: graph and set()", async () => {
  const ctx = fakeAudioContext(), n = await dynamicEq.def.create(ctx, dynamicEq.def.defaults);
  const w = ctx.nodes("Worklet")[0];
  assert.equal(w.name, "m-dynamic-eq");
  assert.equal(n.input, w); assert.equal(n.output, w);
  assert.deepEqual(w.options.processorOptions.p, dynamicEq.def.defaults);
  const q = { ...dynamicEq.def.defaults, output: 2 };
  n.set(q);
  assert.deepEqual(w.port.sent.at(-1), q);
  w.port.onmessage({ data: { r: -4, g: [-4, 0] } });
  assert.equal(n.reduction(), -4);
  assert.deepEqual(n.read(), { bands: [-4, 0] });
  n.dispose();
});

test("dynamic-eq: a loud band is cut by (1 − 1/ratio) per dB over, capped by range; quiet or other bands pass", async () => {
  const band = { type: "peaking", freq: 1000, q: 1, gain: 0, threshold: -30, ratio: 4, range: 12, attack: 0.005, release: 0.1 };
  const loud = sine(1000, -10, 0.5), quiet = sine(1000, -40, 0.5), low = sine(100, -10, 0.5);
  const a = await processor(dynamicEq, { bands: [band], output: 0 });
  const [y] = a.run([loud, loud]);
  near(db(rms(y, 12000)) - db(rms(loud, 12000)), -12, 0.5, "loud 1 kHz: capped at −12 dB");
  assert.ok(a.sent.at(-1).g[0] <= -11.9);
  const b = await processor(dynamicEq, { bands: [{ ...band, range: 24 }], output: 0 });
  const [y2] = b.run([loud, loud]);
  near(db(rms(y2, 12000)) - db(rms(loud, 12000)), -15, 0.6, "20 dB over at 4:1 → −15 dB");
  const c = await processor(dynamicEq, { bands: [band], output: 0 });
  const [y3] = c.run([quiet, quiet]);
  near(db(rms(y3, 12000)), db(rms(quiet, 12000)), 0.01, "under the threshold: untouched");
  const d = await processor(dynamicEq, { bands: [band], output: 0 });
  const [y4] = d.run([low, low]);
  near(db(rms(y4, 12000)), db(rms(low, 12000)), 0.3, "100 Hz: not in the band");
  // the DSP core directly, with a static gain and the output gain
  const st = {}, outs = [new Float32Array(128), new Float32Array(128)];
  const x = sine(1000, -40, 0.2);
  let last = 0;
  for (let s = 0; s + 128 <= x.length; s += 128) {
    dynEqDsp([x.subarray(s, s + 128)], outs, 128, { bands: [{ ...band, gain: 6 }], output: -6 }, st, SR, biquadCoefs, envelope);
    last = Math.max(...outs[1].map(Math.abs));
  }
  near(db(last), -40, 0.3, "+6 dB band, −6 dB output");
});
