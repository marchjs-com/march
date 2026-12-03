// Speech effects: graphs on the fake AudioContext, then reference sounds through the exact processor source the
// browser loads (captured from the blob, run in a stand-in AudioWorkletGlobalScope).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { audioEffectDef } from "../effect.ts";
import { noiseReduction } from "./noise-reduction.ts";
import { dereverb } from "./dereverb.ts";
import { breath } from "./breath.ts";
import { autoGain } from "./auto-gain.ts";
import { leveler } from "./leveler.ts";
import { silenceSkip, silenceDetector, silenceSpans } from "./silence-skip.ts";
import { lufsMeter } from "./loudness.ts";
import { PODCAST_VOICE, VOICE_PRESETS } from "../presets.ts";

const SR = 48000, N = 2048;
const db = (x) => 20 * Math.log10(Math.max(1e-12, x));
const sine = (f, dBFS, secs, phase = 0) => { const n = Math.round(secs * SR), a = 10 ** (dBFS / 20), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = a * Math.sin(2 * Math.PI * f * i / SR + phase); return x; };
const noise = (dBFS, secs, seed = 1) => { let s = seed; const n = Math.round(secs * SR), a = 10 ** (dBFS / 20) * Math.sqrt(3), x = new Float32Array(n); for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; x[i] = a * (s / 2 ** 32 * 2 - 1); } return x; };
const concat = (...xs) => { const o = new Float32Array(xs.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of xs) { o.set(x, k); k += x.length; } return o; };
const add = (...xs) => { const o = new Float32Array(Math.max(...xs.map((x) => x.length))); for (const x of xs) for (let i = 0; i < x.length; i++) o[i] += x[i]; return o; };
const rms = (x, from = 0, to = x.length) => { from = Math.round(from); to = Math.round(to); let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)); };
/** Amplitude of the f Hz component over [from, to) (a whole number of cycles). */
const amp = (x, f, from, to) => { from = Math.round(from); to = Math.round(to); let c = 0, s = 0; for (let i = from; i < to; i++) { c += x[i] * Math.cos(2 * Math.PI * f * i / SR); s += x[i] * Math.sin(2 * Math.PI * f * i / SR); } return 2 * Math.hypot(c, s) / (to - from); };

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
  const send = (m) => proc.port.onmessage({ data: m });
  return { ctx, node, proc, run, send, sent: proc.port.sent };
}

test("speech worklets: graph, options and set()", async () => {
  for (const fx of [noiseReduction, dereverb, breath, autoGain, leveler, silenceSkip]) {
    assert.equal(audioEffectDef(fx.def.type), fx.def);
    assert.equal(fx.def.group, "speech");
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

test("noise reduction (learned profile): white noise down ≥ 10 dB, a 1 kHz tone within 1 dB", async () => {
  const a = await processor(noiseReduction, { amount: 20, mode: "learned" });
  a.send({ cmd: "learn", on: true });
  a.run([noise(-35, 1.5, 1), noise(-35, 1.5, 2)]);
  a.send({ cmd: "learn", on: false });
  const tone = sine(1000, -20, 3), xl = add(tone, noise(-35, 3, 3)), xr = add(tone, noise(-35, 3, 4));
  const [yl] = a.run([xl, xr]);
  // after the latency (N) and a settling second: 1 s window = 1000 whole cycles
  const from = SR + N, to = 2 * SR + N, ain = amp(tone, 1000, from - N, to - N), aout = amp(yl, 1000, from, to);
  assert.ok(Math.abs(db(aout / ain)) < 1, `tone ${db(aout / ain).toFixed(2)} dB`);
  const nz = noise(-35, 2, 5), [yn] = a.run([nz, noise(-35, 2, 6)]);
  const drop = db(rms(nz, N, 2 * SR - N)) - db(rms(yn, N * 2));
  assert.ok(drop >= 10, `noise down ${drop.toFixed(1)} dB`);
  assert.ok(a.sent.some((m) => m.info && m.info.learned === true), "read() reports the learned profile");
  assert.ok(a.sent.at(-1).r < -10, `reduction reading ${a.sent.at(-1).r}`);
});

test("noise reduction (automatic): steady noise down ≥ 10 dB; speech-like tone bursts within 1 dB", async () => {
  const a = await processor(noiseReduction, { amount: 20, mode: "auto" });
  const nz = noise(-35, 4, 7), [y] = a.run([nz, noise(-35, 4, 8)]);
  const drop = db(rms(nz, 2 * SR, 4 * SR - N)) - db(rms(y, 2 * SR + N));
  assert.ok(drop >= 10, `noise down ${drop.toFixed(1)} dB`);
  // 0.5 s on / 0.5 s off bursts over the noise (the tracker must not learn the voice)
  const b = await processor(noiseReduction, { amount: 20, mode: "auto" });
  b.run([noise(-35, 2, 9), noise(-35, 2, 10)]);
  const on = concat(sine(1000, -20, 0.5), new Float32Array(SR / 2)), bursts = concat(on, on, on, on);
  const [yb] = b.run([add(bursts, noise(-35, 4, 11)), add(bursts, noise(-35, 4, 12))]);
  for (const k of [1, 2, 3]) {
    const from = k * SR + 0.1 * SR, to = from + 0.3 * SR;
    const r = db(amp(yb, 1000, from + N, to + N) / amp(bursts, 1000, from, to));
    assert.ok(Math.abs(r) < 1, `burst ${k}: ${r.toFixed(2)} dB`);
  }
});

test("dereverb: a decaying tail is cut ≥ 6 dB more than the direct sound", async () => {
  // a 60 ms noise burst, then its 'reverb': noise falling 60 dB in 0.8 s; three times
  const one = () => { const d = noise(-12, 0.06, 21), t = noise(-18, 1.2, 22); for (let i = 0; i < t.length; i++) t[i] *= 10 ** (-3 * i / (0.8 * SR)); return concat(d, t); };
  const x = concat(one(), one(), one());
  const a = await processor(dereverb, { amount: 20, time: 0.8, early: 40 });
  const [y] = a.run([x, x]);
  const seg = 1.26 * SR, dir = [], tail = [];
  for (let k = 1; k < 3; k++) {
    const s = k * seg;
    dir.push(db(rms(y, s + N, s + N + 0.06 * SR)) - db(rms(x, s, s + 0.06 * SR)));
    tail.push(db(rms(y, s + N + 0.2 * SR, s + N + 0.6 * SR)) - db(rms(x, s + 0.2 * SR, s + 0.6 * SR)));
  }
  const d = dir.reduce((s, v) => s + v) / 2, t = tail.reduce((s, v) => s + v) / 2;
  assert.ok(d > -4, `direct ${d.toFixed(1)} dB`);
  assert.ok(d - t >= 6, `tail ${t.toFixed(1)} dB vs direct ${d.toFixed(1)} dB`);
});

test("breath: a quiet noisy breath between voiced parts is ducked by the amount, the voice untouched", async () => {
  const voice = (secs) => add(sine(150, -20, secs), sine(300, -24, secs), sine(450, -28, secs), sine(900, -32, secs), sine(1800, -38, secs));
  const x = concat(voice(1), noise(-42, 0.5, 31), voice(1));
  const a = await processor(breath, { amount: 12 });
  const [y] = a.run([x, x]);
  const br = db(rms(y, SR + N + 0.15 * SR, SR + N + 0.4 * SR)) - db(rms(x, SR + 0.15 * SR, SR + 0.4 * SR));
  assert.ok(br < -9 && br > -13, `breath ${br.toFixed(1)} dB`);
  const v = db(rms(y, 1.8 * SR + N, 2.4 * SR + N)) - db(rms(x, 1.8 * SR, 2.4 * SR));
  assert.ok(Math.abs(v) < 0.5, `voice ${v.toFixed(2)} dB`);
  const v0 = db(rms(y, 0.3 * SR + N, 0.9 * SR + N)) - db(rms(x, 0.3 * SR, 0.9 * SR));
  assert.ok(Math.abs(v0) < 0.5, `voice ${v0.toFixed(2)} dB`);
});

test("auto gain: speech at −30 LUFS rises to the −18 target; pauses hold the gain; caps apply", async () => {
  const x = concat(sine(997, -30, 14), new Float32Array(SR * 2));
  const a = await processor(autoGain, { target: -18, speed: 2, maxBoost: 18 });
  const [y, y2] = a.run([x, x]);
  const m = lufsMeter(SR); m.push(y.subarray(10 * SR, 14 * SR), y2.subarray(10 * SR, 14 * SR));
  assert.ok(Math.abs(m.integrated() - -18) < 1, `output ${m.integrated()} LUFS`);
  assert.ok(Math.abs(a.sent.at(-1).gain - 12) < 1, `gain held through the pause: ${a.sent.at(-1).gain}`);
  const b = await processor(autoGain, { target: -18, speed: 2, maxBoost: 6 });
  b.run([x, x]);
  assert.ok(Math.abs(b.sent.at(-1).gain - 6) < 0.2, "capped at maxBoost");
  const c = await processor(autoGain, { target: -18, speed: 2, maxCut: 3 });
  const loud = sine(997, -6, 10);
  c.run([loud, loud]);
  assert.ok(Math.abs(c.sent.at(-1).gain - -3) < 0.2, "capped at maxCut");
});

test("leveler: a quiet and a loud speaker both end near the target; pauses hold, a long one lets the boost go", async () => {
  const quiet = sine(220, -34, 2), loud = sine(330, -12, 2, 1), gap = noise(-70, 2, 41);
  const x = concat(quiet, gap, loud);
  const a = await processor(leveler, { target: -20, range: 18, speed: 0.3 });
  const [y] = a.run([x, x]);
  const q = db(rms(y, 1.4 * SR, 2 * SR)), l = db(rms(y, 5.4 * SR, 6 * SR));
  assert.ok(Math.abs(q - -20) < 1 && Math.abs(l - -20) < 1, `quiet ${q.toFixed(1)}, loud ${l.toFixed(1)} dBFS RMS`);
  // never raised beyond the speaker's own gain (+17 dB), and back near 0 dB at the end of the long pause
  const gain = (from, to) => db(rms(y, from * SR, to * SR)) - db(rms(x, from * SR, to * SR));
  assert.ok(gain(2.1, 2.5) < 18, `pause start ${gain(2.1, 2.5).toFixed(1)} dB (held)`);
  assert.ok(gain(3.5, 4) < 3, `long pause ${gain(3.5, 4).toFixed(1)} dB`);
  assert.ok(db(rms(y, 3.5 * SR, 4 * SR)) < -65);
});

test("silence detector: spans of quiet ≥ minSilence, starting where the quiet began", () => {
  const x = concat(sine(500, -20, 1), noise(-70, 1, 51), sine(500, -20, 0.5), new Float32Array(SR / 5), sine(500, -20, 0.5), new Float32Array(SR));
  const d = silenceDetector({ threshold: -45, minSilence: 0.5, sampleRate: SR });
  const changes = [];
  for (let s = 0; s < x.length; s += 128) if (d.push(x.subarray(s, s + 128))) changes.push([d.silent(), +d.time().toFixed(2)]);
  const sp = d.spans();
  assert.equal(sp.length, 2, JSON.stringify(sp));
  assert.ok(Math.abs(sp[0].start - 1) < 0.02 && Math.abs(sp[0].end - 2) < 0.02, JSON.stringify(sp[0]));
  assert.ok(Math.abs(sp[1].start - 3.2) < 0.02 && sp[1].end === Infinity);
  assert.deepEqual(changes.map((c) => c[0]), [true, false, true]);
  assert.ok(Math.abs(changes[0][1] - 1.5) < 0.02, "known once minSilence has passed");
  const closed = silenceSpans({ numberOfChannels: 1, sampleRate: SR, getChannelData: () => x });
  assert.ok(Math.abs(closed[1].end - x.length / SR) < 1e-9);
});

test("silence skip: the sound passes unchanged; { silent } posted on each change; subscribe() follows it", async () => {
  const x = concat(sine(500, -20, 1), new Float32Array(SR), sine(500, -20, 0.5));
  const a = await processor(silenceSkip, { threshold: -45, minSilence: 0.5 });
  const [y, y2] = a.run([x, x]);
  for (let i = 0; i < x.length; i++) if (y[i] !== x[i] || y2[i] !== x[i]) assert.fail(`sample ${i} changed`);
  assert.deepEqual(a.sent.map((m) => m.silent), [true, false]);
  assert.ok(Math.abs(a.sent[0].time - 1.5) < 0.02 && Math.abs(a.sent[1].time - 2) < 0.02, JSON.stringify(a.sent));
  const ctx = fakeAudioContext(), n = await silenceSkip.def.create(ctx, silenceSkip.def.defaults), w = ctx.nodes("Worklet")[0];
  const seen = [], off = n.subscribe((s) => seen.push(s));
  w.port.onmessage({ data: { silent: true, time: 3 } });
  assert.deepEqual(n.read(), { silent: true, since: 3 });
  off();
  w.port.onmessage({ data: { silent: false, time: 4 } });
  assert.deepEqual(seen, [true]);
  n.dispose();
});

test("voice presets: plain JSON chains of registered effects with ids; podcast voice ends at −16 LUFS, −1 dBTP", () => {
  assert.deepEqual(PODCAST_VOICE.map((f) => f.type), ["noise-reduction", "eq", "compressor", "deesser", "loudness", "limiter"]);
  assert.equal(PODCAST_VOICE.find((f) => f.type === "loudness").params.target, -16);
  assert.equal(PODCAST_VOICE.find((f) => f.type === "limiter").params.ceiling, -1);
  assert.deepEqual(VOICE_PRESETS.map((p) => p.id), ["podcast-voice", "clean-voice", "broadcast", "phone-call"]);
  for (const p of VOICE_PRESETS) {
    assert.ok(p.label && p.desc);
    const ids = p.chain.map((f) => f.id);
    assert.equal(new Set(ids).size, ids.length, `${p.id}: unique ids`);
    for (const f of p.chain) {
      const def = audioEffectDef(f.type);
      assert.ok(def, f.type);
      assert.deepEqual(Object.keys(f.params).sort(), Object.keys(def.defaults).sort(), `${p.id}/${f.type} params`);
      for (const [k, v] of Object.entries(f.params)) {
        const spec = def.params?.[k];
        if (typeof v === "number" && spec && "min" in spec) assert.ok(v >= spec.min && v <= spec.max, `${p.id}/${f.type}.${k}=${v}`);
      }
    }
    assert.deepEqual(JSON.parse(JSON.stringify(p.chain)), p.chain, "plain JSON");
  }
});
