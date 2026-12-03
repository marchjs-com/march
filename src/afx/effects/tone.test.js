// Tone & character effects: graphs on the fake AudioContext, then reference sounds through the DSP cores (the pitch
// worklets through the exact processor source the browser loads, run in a stand-in AudioWorkletGlobalScope).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { voiceKit } from "./voice-kit.ts";
import { pitchShift, pitchShiftDsp } from "./pitch-shift.ts";
import { formant, formantDsp } from "./formant.ts";
import { pitchCorrect } from "./pitch-correct.ts";
import { stretch } from "../stretch.ts";
import { distortion } from "./distortion.ts";
import { overdrive } from "./overdrive.ts";
import { lofi, lofiDsp } from "./lofi.ts";
import { crush } from "./bitcrusher.ts";
import { telephone } from "./telephone.ts";
import { radio } from "./radio.ts";
import { megaphone } from "./megaphone.ts";
import { vinyl, vinylNoise } from "./vinyl.ts";
import { cassette } from "./cassette.ts";
import { distortionCurve, applyCurve } from "./tone-kit.ts";

const SR = 48000;
const sine = (f, secs, a = 0.5, sr = SR) => { const n = Math.round(secs * sr), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = a * Math.sin(2 * Math.PI * f * i / sr); return x; };
const saw = (f, secs, sr = SR) => { const n = Math.round(secs * sr), x = new Float32Array(n); for (let k = 1; k * f < 6000; k++) for (let i = 0; i < n; i++) x[i] += 0.3 * Math.sin(2 * Math.PI * k * f * i / sr) / k; return x; };
/** Frequency from rising zero crossings (interpolated) in [from, to). */
const zcFreq = (y, from, to, sr = SR) => {
  let first = -1, last = -1, count = 0;
  for (let i = Math.max(1, from); i < to; i++) if (y[i - 1] < 0 && y[i] >= 0) { const t = i - 1 + y[i - 1] / (y[i - 1] - y[i]); if (first < 0) first = t; last = t; count++; }
  return (count - 1) / ((last - first) / sr);
};
const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)); };
/** Brightness: RMS of the first difference over RMS (rises with high-frequency content). */
const bright = (x, from, to) => { let d = 0, s = 0; for (let i = from + 1; i < to; i++) { d += (x[i] - x[i - 1]) ** 2; s += x[i] ** 2; } return Math.sqrt(d / s); };
const amp = (x, f, sr = SR) => { let re = 0, im = 0; for (let i = 0; i < x.length; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im -= x[i] * Math.sin(2 * Math.PI * f * i / sr); } return 2 * Math.hypot(re, im) / x.length; };
const thd = (y, f) => { let h = 0; for (let k = 2; k <= 9; k++) h += amp(y, k * f) ** 2; return Math.sqrt(h) / amp(y, f); };

function reaches(from, to) {
  const seen = new Set(), q = [from];
  while (q.length) { const n = q.shift(); if (n === to) return true; if (!n || seen.has(n) || !n.out) continue; seen.add(n); for (const e of n.out) q.push(e.to); }
  return false;
}
/** Build on the fake context: input reaches output, defaults in range, set() writes params or posts them. */
async function checkGraph(fx) {
  const ctx = fakeAudioContext(), d = fx.def;
  const n = await d.create(ctx, { ...d.defaults });
  assert.ok(reaches(n.input, n.output), `${d.type}: input reaches output`);
  for (const [k, v] of Object.entries(d.defaults)) { const s = d.params?.[k]; if (typeof v === "number" && s && "min" in s) assert.ok(v >= s.min && v <= s.max, `${d.type}.${k} in range`); }
  const snap = () => JSON.stringify(ctx._nodes.map((nd) => Object.entries(nd).filter(([, v]) => v && typeof v === "object" && "events" in v).map(([k, v]) => [k, v.value])));
  const sent = () => ctx.nodes("Worklet").reduce((s, w) => s + w.port.sent.length, 0);
  const before = snap(), s0 = sent(), changed = { ...d.defaults };
  for (const [k, v] of Object.entries(changed)) { const s = d.params?.[k]; if (typeof v === "number" && s && "min" in s) changed[k] = s.min + (s.max - s.min) * 0.37; }
  n.set(changed, 0);
  assert.ok(snap() !== before || sent() > s0, `${d.type}: set() writes`);
  for (const w of ctx.nodes("Worklet")) if (w.port.sent.length) assert.deepEqual(w.port.sent.at(-1), changed, `${d.type}: params posted`);
  n.dispose();
  return ctx;
}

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
  const run = (inputs, channels = 2) => {
    const len = inputs[0].length, outs = Array.from({ length: channels }, () => new Float32Array(len));
    for (let s = 0; s < len; s += 128) { const e = Math.min(len, s + 128); proc.process([inputs.map((x) => x.subarray(s, e))], [outs.map((y) => y.subarray(s, e))], {}); }
    return outs;
  };
  return { run, sent: proc.port.sent };
}
/** Run a block core directly over whole signals. */
const runCore = (core, p, inputs, h, channels = inputs.length, sr = SR) => {
  const st = {}, len = inputs[0].length, outs = Array.from({ length: channels }, () => new Float32Array(len));
  for (let s = 0; s < len; s += 128) { const e = Math.min(len, s + 128); core(inputs.map((x) => x.subarray(s, e)), outs.map((y) => y.subarray(s, e)), e - s, p, st, sr, h); }
  return outs;
};

test("tone & character: graphs connect, defaults in range, set() writes", async () => {
  for (const fx of [pitchShift, formant, pitchCorrect, distortion, overdrive, lofi, telephone, radio, megaphone, vinyl, cassette]) {
    assert.equal(fx.def.group === "pitch" || fx.def.group === "character", true, fx.def.type);
    await checkGraph(fx);
  }
  const ctx = await checkGraph(distortion);
  const sh = ctx.nodes("WaveShaper")[0];
  assert.equal(sh.oversample, "4x");
  assert.ok(sh.curve instanceof Float32Array && sh.curve.length > 1000);
});

test("pitch shift: ratio by zero crossings within 2 % (worklet source), any quality", async () => {
  for (const [semis, cents, quality] of [[7, 0, "balanced"], [-12, 0, "smooth"], [3, 50, "fast"], [12, 0, "balanced"]]) {
    const { run } = await processor(pitchShift, { semitones: semis, cents, quality });
    const x = sine(440, 1.5);
    const [y, y2] = run([x, x]);
    const want = 440 * 2 ** ((semis + cents / 100) / 12), got = zcFreq(y, 0.3 * SR, y.length);
    assert.ok(Math.abs(got / want - 1) < 0.02, `${semis} st ${cents} c: ${got.toFixed(1)} Hz, want ${want.toFixed(1)}`);
    assert.ok(rms(y, 0.3 * SR) > 0.2, "keeps its level");
    assert.deepEqual(y, y2);
  }
  // the core directly, 0 st: passes through unchanged
  const x = sine(300, 0.1);
  const [y] = runCore(pitchShiftDsp, { semitones: 0, cents: 0, quality: "balanced" }, [x], voiceKit);
  assert.deepEqual(y, x);
});

test("formant shift: the fundamental stays (YIN within 2 %), the colour moves", () => {
  const x = saw(150, 1.5), from = Math.round(0.4 * SR), to = x.length;
  const d = new Float64Array(SR / 60);
  for (const shift of [5, -5]) {
    const [y] = runCore(formantDsp, { shift }, [x], voiceKit);
    for (const at of [0.5, 0.8, 1.1]) {
      const f0 = voiceKit.yin(y, Math.round(at * SR), 1024, SR, 60, 1000, 0.15, d);
      assert.ok(Math.abs(f0 / 150 - 1) < 0.02, `shift ${shift}: f0 ${f0.toFixed(2)} Hz`);
    }
    const bx = bright(x, from, to), by = bright(y, from, to);
    assert.ok(shift > 0 ? by > bx * 1.15 : by < bx / 1.15, `shift ${shift}: brightness ${bx.toFixed(3)} → ${by.toFixed(3)}`);
    assert.ok(rms(y, from, to) > rms(x, from, to) * 0.3);
  }
  // 0: delayed copy (latency 1024)
  const [z] = runCore(formantDsp, { shift: 0 }, [x], voiceKit);
  let err = 0;
  for (let i = 4096; i < 20000; i++) err = Math.max(err, Math.abs(z[i] - x[i - 1024]));
  assert.ok(err < 1e-3, `identity error ${err}`);
});

test("pitch correct: a 450 Hz tone snaps to 440 in A major (worklet source), 470 Hz to B4 in C major", async () => {
  const { run, sent } = await processor(pitchCorrect, { key: "A", scale: "major", speed: 0, mix: 1 });
  const x = sine(450, 2);
  const [y] = run([x, x]);
  const got = zcFreq(y, SR, 2 * SR);
  assert.ok(Math.abs(got - 440) < 1.5, `got ${got.toFixed(2)} Hz`);
  const last = sent.at(-1);
  assert.equal(last.note, "A4");
  assert.ok(Math.abs(last.hz - 450) < 2, `detected ${last.hz}`);
  const c = await processor(pitchCorrect, { key: "C", scale: "major", speed: 30 });
  const [yc] = c.run([sine(470, 2), sine(470, 2)]);
  assert.ok(Math.abs(zcFreq(yc, SR, 2 * SR) - 493.88) < 2);
  // chromatic: 450 → A4 too; mix 0: untouched
  const m = await processor(pitchCorrect, { key: "C", scale: "chromatic", speed: 0, mix: 0 });
  const [ym] = m.run([x, x]);
  assert.ok(Math.abs(zcFreq(ym, SR, 2 * SR) - 450) < 0.5);
});

test("time stretch: WSOLA keeps the pitch within 2 % at 0.5× and 2×, length follows the rate", () => {
  const x = sine(440, 1), x2 = sine(440, 1, 0.3);
  for (const rate of [0.5, 2, 0.8, 1.25]) {
    const [y, y2] = stretch([x, x2], rate, SR);
    assert.equal(y.length, Math.round(SR / rate));
    const f = zcFreq(y, Math.round(0.05 * y.length), Math.round(0.95 * y.length));
    assert.ok(Math.abs(f / 440 - 1) < 0.02, `${rate}×: ${f.toFixed(2)} Hz`);
    assert.ok(Math.abs(rms(y, 2400, y.length - 2400) - 0.5 / Math.SQRT2) < 0.06, `${rate}×: level ${rms(y, 2400, y.length - 2400)}`);
    assert.ok(Math.abs(rms(y2, 2400, y.length - 2400) / rms(y, 2400, y.length - 2400) - 0.6) < 0.02, "channels move together");
  }
});

test("distortion: every curve adds harmonics as the drive rises; a clean hard clip stays clean", () => {
  const x = sine(500, 0.2, 0.5), shape = (c) => x.map((v) => applyCurve(c, v));
  for (const kind of ["soft", "hard", "fuzz", "tube", "tape", "diode"]) {
    const lo = thd(shape(distortionCurve(kind, 0.1)), 500), hi = thd(shape(distortionCurve(kind, 0.7)), 500);
    assert.ok(hi > 0.1 && hi > lo * 1.5, `${kind}: THD ${lo.toFixed(4)} → ${hi.toFixed(4)}`);
    const c = distortionCurve(kind, 0.5);
    assert.ok(Math.abs(Math.max(...c.map(Math.abs)) - 1) < 1e-6, `${kind}: peak-normalised`);
  }
  assert.ok(thd(shape(distortionCurve("hard", 0)), 500) < 1e-3);
});

test("lofi: the core crushes like the bitcrusher and adds reproducible hiss", () => {
  const x = sine(300, 0.1, 0.8);
  const [y] = runCore(lofiDsp, { bits: 4, downsample: 3, bandwidth: 6000, wow: 0, noise: 0 }, [x], { crush });
  const ref = new Float32Array(x.length);
  const st = new Float32Array(2);
  for (let s = 0; s < x.length; s += 128) crush(x.subarray(s, s + 128), ref.subarray(s, s + 128), 4, 3, st);
  assert.deepEqual(y, ref);
  assert.ok(new Set(y).size <= 17);
  const z = new Float32Array(4800);
  const [n1] = runCore(lofiDsp, { bits: 16, downsample: 1, bandwidth: 6000, wow: 0, noise: 1 }, [z], { crush });
  const [n2] = runCore(lofiDsp, { bits: 16, downsample: 1, bandwidth: 6000, wow: 0, noise: 1 }, [z], { crush });
  assert.deepEqual(n1, n2);
  assert.ok(rms(n1) > 0.005 && rms(n1) < 0.05, `hiss ${rms(n1)}`);
});

test("vinyl: seeded surface noise is deterministic, a new seed is a new record", () => {
  const a = vinylNoise(SR, 1, 5), b = vinylNoise(SR, 1, 5), c = vinylNoise(SR, 1, 6);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.crackle[0], c.crackle[0]);
  for (const x of [...a.crackle, ...a.pops, a.rumble]) assert.ok(Math.abs(Math.max(...x.map(Math.abs)) - 1) < 1e-6);
  // pops are sparse, rumble is low: its zero crossings are few
  let z = 0;
  for (let i = 1; i < a.rumble.length; i++) if (a.rumble[i - 1] < 0 && a.rumble[i] >= 0) z++;
  assert.ok(z < 80, `rumble crossings ${z}`);
  assert.ok(a.pops[0].filter((v) => Math.abs(v) > 0.05).length < SR * 0.05);
});
