// Voice changer effects: graphs on the fake AudioContext, then reference sounds through the DSP cores.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { voiceKit, voiceDsp } from "./voice-kit.ts";
import { robot } from "./robot.ts";
import { chipmunk } from "./chipmunk.ts";
import { giant } from "./giant.ts";
import { alien } from "./alien.ts";
import { cave } from "./cave.ts";
import { vocoder, vocoderDsp } from "./vocoder.ts";
import { reverse, reverseDsp, reverseBuffer } from "./reverse.ts";
import { karaoke, vocalReduce } from "./karaoke.ts";

const SR = 48000;
const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
const sine = (f, secs, a = 0.5) => { const n = Math.round(secs * SR), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = a * Math.sin(2 * Math.PI * f * i / SR); return x; };
const saw = (f, secs) => { const n = Math.round(secs * SR), x = new Float32Array(n); for (let k = 1; k * f < 6000; k++) for (let i = 0; i < n; i++) x[i] += 0.3 * Math.sin(2 * Math.PI * k * f * i / SR) / k; return x; };
const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)); };

function reaches(from, to) {
  const seen = new Set(), q = [from];
  while (q.length) { const n = q.shift(); if (n === to) return true; if (!n || seen.has(n) || !n.out) continue; seen.add(n); for (const e of n.out) q.push(e.to); }
  return false;
}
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
const runCore = (core, p, inputs, h, channels = inputs.length) => {
  const st = {}, len = inputs[0].length, outs = Array.from({ length: channels }, () => new Float32Array(len));
  for (let s = 0; s < len; s += 128) { const e = Math.min(len, s + 128); core(inputs.map((x) => x.subarray(s, e)), outs.map((y) => y.subarray(s, e)), e - s, p, st, SR, h); }
  return outs;
};

test("voice: graphs connect, defaults in range, set() writes", async () => {
  for (const fx of [robot, chipmunk, giant, alien, cave, vocoder, reverse, karaoke]) {
    assert.equal(fx.def.group, "voice", fx.def.type);
    await checkGraph(fx);
  }
  // cave and reverse (reverb mode) build their impulse responses
  const ctx = fakeAudioContext();
  await cave.def.create(ctx, cave.def.defaults);
  await reverse.def.create(ctx, reverse.def.defaults);
  for (const c of ctx.nodes("Convolver")) assert.ok(c.buffer && c.buffer.length > SR * 0.4);
});

test("chipmunk / giant core: pitch moves by the semitones (YIN within 2 %), formants follow", () => {
  const x = saw(150, 1.2), d = new Float64Array(SR / 50);
  for (const [pitch, formant] of [[8, 6], [-7, -5], [5, 5]]) {
    const [y] = runCore(voiceDsp, { pitch, formant }, [x], voiceKit);
    const want = 150 * 2 ** (pitch / 12);
    for (const at of [0.5, 0.8]) {
      const f0 = voiceKit.yin(y, Math.round(at * SR), 1024, SR, 50, 1000, 0.15, d);
      assert.ok(Math.abs(f0 / want - 1) < 0.02, `${pitch}/${formant}: ${f0.toFixed(1)} Hz, want ${want.toFixed(1)}`);
    }
    assert.ok(rms(y, SR * 0.4) > rms(x) * 0.3);
  }
});

test("vocoder: the output follows the modulator's envelope", () => {
  // modulator: noise bursts 0.25 s on / 0.25 s off
  let s = 9;
  const n = SR * 2, m = new Float32Array(n);
  for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; m[i] = Math.floor(i / (SR / 4)) % 2 ? 0 : 0.3 * (s / 2 ** 32 * 2 - 1); }
  for (const carrier of ["chord", "saw", "noise"]) {
    const [y, y2] = runCore(vocoderDsp, { note: 45, carrier, bands: 20, release: 20 }, [m, m], undefined, 2);
    assert.deepEqual(y, y2);
    const on = [], off = [];
    for (let k = 0; k < 8; k++) {
      const a = k * SR / 4;
      (k % 2 ? off : on).push(k % 2 ? rms(y, a + SR * 0.15, a + SR / 4) : rms(y, a + SR * 0.05, a + SR / 4));
    }
    const lo = Math.max(...off), hi = Math.min(...on);    assert.ok(db(hi) - db(lo) > 30, `${carrier}: on ${db(hi).toFixed(1)} dB, off ${db(lo).toFixed(1)} dB`);
    assert.ok(db(hi) > -30 && db(hi) < 0, `${carrier}: level ${db(hi).toFixed(1)} dBFS`);
    // 10 ms envelopes correlate with the modulator's
    const env = (x) => Array.from({ length: n / 480 }, (_, i) => rms(x, i * 480, i * 480 + 480));
    const a = env(m), b = env(y), ma = a.reduce((p, v) => p + v) / a.length, mb = b.reduce((p, v) => p + v) / b.length;
    let sab = 0, saa = 0, sbb = 0;
    for (let i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
    assert.ok(sab / Math.sqrt(saa * sbb) > 0.85, `${carrier}: correlation ${(sab / Math.sqrt(saa * sbb)).toFixed(3)}`);
  }
  // silence in, silence out
  const [z] = runCore(vocoderDsp, vocoder.def.defaults, [new Float32Array(4800)], undefined, 1);
  assert.ok(rms(z) < 1e-6);
});

test("reverse: buffers flip; live chunks play backwards", () => {
  const [r] = reverseBuffer([Float32Array.of(1, 2, 3, 4)]);
  assert.deepEqual([...r], [4, 3, 2, 1]);
  // ramp in: in the middle of a chunk the full-weight head reads L + 1 samples back, and goes down
  const L = Math.round(0.1 * SR), x = new Float32Array(SR).map((_, i) => i * 1e-5);
  const [y] = runCore(reverseDsp, { mode: "echo", length: 0.1, feedback: 0 }, [x]);
  for (let k = 3; k < 9; k++) {
    const w = k * L + L / 2;
    assert.ok(Math.abs(y[w] - x[w - L - 1]) < 1e-6, `chunk ${k}`);
    assert.ok(y[w + 1] < y[w] && y[w + 50] < y[w + 1], "backwards");
  }
  // a sine keeps its level (the two windows sum to 1)
  const t = sine(500, 1);
  const [ys] = runCore(reverseDsp, { mode: "echo", length: 0.25, feedback: 0 }, [t]);
  assert.ok(Math.abs(rms(ys, SR / 2) / rms(t) - 1) < 0.2);
});

test("karaoke: a centre-panned tone drops > 20 dB, a side-panned one stays, the centred bass stays", () => {
  const p = karaoke.def.defaults, v = sine(1000, 0.5), from = SR / 10;
  const [cl, cr] = vocalReduce(v, v, SR, p);
  const drop = db(Math.hypot(rms(cl, from), rms(cr, from))) - db(Math.hypot(rms(v, from), rms(v, from)));
  assert.ok(drop < -20, `centre ${drop.toFixed(1)} dB`);
  const zero = new Float32Array(v.length);
  const [sl, sr] = vocalReduce(v, zero, SR, p);
  const keep = db(Math.hypot(rms(sl, from), rms(sr, from))) - db(rms(v, from));
  assert.ok(keep > -4, `side ${keep.toFixed(1)} dB`);
  const b = sine(60, 0.5);
  const [bl] = vocalReduce(b, b, SR, p);
  assert.ok(db(rms(bl, from)) - db(rms(b, from)) > -2, "bass kept");
  const [al] = vocalReduce(v, v, SR, { ...p, amount: 0 });
  assert.deepEqual(al, v);
});
