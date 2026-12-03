// Music effects: graphs on the fake AudioContext, curves and schedules, and the loop slicer's worklet source run over
// a reference signal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { audioEffectDef } from "../effect.ts";
import { eqResponse } from "./eq.ts";
import { sidechainPump, pumpCurve, pumpTrigger } from "./sidechain-pump.ts";
import { djFilter, djFilterFreqs } from "./dj-filter.ts";
import { loopSlicer, sliceDsp } from "./loop-slicer.ts";
import { metronome, metronomeTicks, clickSamples } from "./metronome.ts";

const SR = 48000;
const ALL = [sidechainPump, djFilter, loopSlicer, metronome];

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
  return { ctx, node, run, send };
}

/** A fake context whose buffer sources record start / stop times. */
function timedContext(sr = SR) {
  const ctx = fakeAudioContext({ sampleRate: sr }), make = ctx.createBufferSource;
  ctx.createBufferSource = () => { const s = make(); s.start = (t = 0, off = 0) => { s.started = true; s.at = t; s.offset = off; }; s.stop = (t) => { s.stoppedAt = t ?? 0; }; return s; };
  return ctx;
}

test("music effects: registered, defaults within ranges, graph connects", async () => {
  for (const fx of ALL) {
    const d = fx.def;
    assert.equal(audioEffectDef(d.type), d);
    assert.equal(d.group, "music");
    for (const [k, v] of Object.entries(d.defaults)) {
      const spec = d.params[k];
      assert.ok(spec, `${d.type}.${k} has a spec`);
      if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${d.type}.${k}`);
      else if (spec.kind === "bool") assert.equal(typeof v, "boolean");
      else assert.ok(v >= spec.min && v <= spec.max, `${d.type}.${k}`);
    }
    const ctx = timedContext(), n = await d.create(ctx, d.defaults);
    assert.ok(n.input && n.output, d.type);
    n.dispose();
  }
});

test("sidechain pump: curve shapes, loop through −depth into the gain, tempo glide, trigger", async () => {
  for (const shape of ["exp", "linear", "smooth", "hard"]) {
    const c = pumpCurve(shape, 0.5, 1000, 0.01);
    assert.equal(c[0], 0);
    assert.ok(Math.abs(c[10] - 1) < 1e-6, shape);
    for (let i = 11; i < 1000; i++) assert.ok(c[i] <= c[i - 1] + 1e-7, `${shape} falls at ${i}`);
    assert.equal(c[600], 0, `${shape}: open after the release`);
  }
  const ctx = timedContext(), n = await sidechainPump.def.create(ctx, sidechainPump.def.defaults);
  const [vca, amt] = ctx.nodes("Gain"), src = ctx.nodes("BufferSource")[0];
  assert.equal(n.input, vca); assert.equal(n.output, vca);
  assert.ok([...amt.out].some((e) => e.to === vca.gain), "−depth drives the gain param");
  assert.ok([...src.out].some((e) => e.to === amt));
  assert.equal(amt.gain.value, -0.7);
  assert.equal(src.loop, true);
  assert.equal(src.buffer.length, 24000, "1/4 at 120 BPM = 0.5 s");
  n.set({ ...sidechainPump.def.defaults, bpm: 125 }, 0.05);
  assert.ok(Math.abs(src.playbackRate.value - 125 / 120) < 1e-9);
  n.set({ ...sidechainPump.def.defaults, bpm: 125, rate: "1/8", depth: 0.5 });
  const src2 = ctx.nodes("BufferSource")[1];
  assert.ok(src2.started && src.stoppedAt !== undefined && src.out.size === 0, "loop rebuilt");
  assert.equal(src2.buffer.length, 11520, "1/8 at 125 BPM");
  assert.equal(amt.gain.value, -0.5);
  assert.ok(n.reduction() <= 0);
  // trigger mode: no loop until triggered, then a one-shot at the given time
  n.set({ ...sidechainPump.def.defaults, mode: "trigger" });
  const before = ctx.nodes("BufferSource").length;
  pumpTrigger(n, 1.5);
  const shot = ctx.nodes("BufferSource")[before];
  assert.ok(shot && !shot.loop && shot.at === 1.5);
  n.dispose();
});

test("dj filter: centre open, left low-pass, right high-pass, resonance only when engaged", async () => {
  const c = djFilterFreqs(0, 1, SR);
  assert.ok(c.lp >= 19000 && c.hp <= 20 && c.lpQ === -3 && c.hpQ === -3);
  const l = djFilterFreqs(-1, 0.5, SR), r = djFilterFreqs(1, 0.5, SR);
  assert.ok(Math.abs(l.lp - 60) < 1e-6 && l.hp === 10 && l.lpQ === 6);
  assert.ok(Math.abs(r.hp - 8000) < 1e-6 && r.lp >= 19000 && r.hpQ === 6);
  let prev = Infinity;
  for (let x = -0.03; x >= -1; x -= 0.05) { const f = djFilterFreqs(x, 0, SR).lp; assert.ok(f < prev); prev = f; }
  // the response at −0.5: 5 kHz well down, 100 Hz untouched
  const h = djFilterFreqs(-0.5, 0, SR), q = 10 ** (h.lpQ / 20);
  const resp = eqResponse([{ type: "lowpass", freq: h.lp, gain: 0, q }], [100, 5000], SR);
  assert.ok(Math.abs(resp[0]) < 0.5 && resp[1] < -12, String(resp));
  const ctx = fakeAudioContext(), n = await djFilter.def.create(ctx, djFilter.def.defaults);
  const [lp, hp] = ctx.nodes("Biquad");
  assert.equal(lp.type, "lowpass"); assert.equal(hp.type, "highpass");
  assert.deepEqual(ctx.edges(), [[lp.id, hp.id]]);
  assert.equal(lp.frequency.events.length, 0, "first values are immediate");
  assert.ok(lp.frequency.value >= 19000);
  n.set({ ...djFilter.def.defaults, position: 0.6 });
  assert.ok(Math.abs(hp.frequency.value - djFilterFreqs(0.6, 0.4, SR).hp) < 1e-9 && hp.frequency.value > 500 && lp.frequency.value >= 19000);
  assert.equal(hp.frequency.events.at(-1)[0], "target", "glides");
  assert.ok(djFilter.def.identity(djFilter.def.defaults));
});

test("loop slicer: hold repeats the last beat exactly, rolls shorter, releases to the live input", async () => {
  const bpm = 120, beat = SR * 60 / bpm;
  const { node, run, send, ctx } = await processor(loopSlicer, { bpm, beats: "1" });
  const w = ctx.nodes("Worklet")[0];
  assert.equal(w.name, "m-loop-slicer");
  node.set({ ...loopSlicer.def.defaults, hold: true });
  assert.equal(w.port.sent.at(-1).hold, true);
  const ramp = (from, len) => { const x = new Float32Array(len); for (let i = 0; i < len; i++) x[i] = ((from + i) % 9973) / 9973; return x; };
  const A = SR * 1.5;
  const live = run([ramp(0, A), ramp(0, A)]);
  assert.deepEqual(live[0], ramp(0, A), "no hold: passes through");
  send({ bpm, beats: "1", hold: true });
  const held = run([ramp(A, SR * 2), ramp(A, SR * 2)])[0];
  const F = Math.round(4 * SR / 1000);
  for (let t = F + 1; t + beat < held.length; t += 997) assert.ok(Math.abs(held[t] - held[t + beat]) < 1e-6, `periodic at ${t}`);
  // after the fade in the loop is the last beat before the hold, continuing past its start seamlessly
  assert.ok(Math.abs(held[F + 10] - ramp(A - beat + F + 10, 1)[0]) < 1e-6);
  send({ bpm, beats: "1/4", hold: true });
  const roll = run([ramp(0, SR), ramp(0, SR)])[0], q = beat / 4;
  for (let t = 2000; t + q < roll.length; t += 991) assert.ok(Math.abs(roll[t] - roll[t + q]) < 1e-6, `rolled at ${t}`);
  send({ bpm, beats: "1/4", hold: false });
  const back = run([ramp(5, SR), ramp(5, SR)])[0];
  assert.ok(Math.abs(back[2000] - ramp(5, 2001)[2000]) < 1e-7, "released");
  // the DSP alone: a mono input feeds both outputs
  const st = {}, o = [new Float32Array(128), new Float32Array(128)];
  sliceDsp([ramp(0, 128)], o, 128, { beats: "1/16", hold: false, bpm: 120, fade: 2 }, st, SR);
  assert.deepEqual(o[1], ramp(0, 128));
});

test("metronome: exact tick times, accents, re-anchoring, scheduled on the audio clock", async () => {
  const t = metronomeTicks(0.05, 120, 4, 0, 2.06);
  assert.deepEqual(t.map((x) => x.time), [0, 1, 2, 3, 4].map((k) => 0.05 + k * 0.5));
  assert.deepEqual(t.map((x) => x.accent), [true, false, false, false, true]);
  const u = metronomeTicks(1, 90, 3, 2, 4, 1);
  for (const x of u) assert.equal(x.time, 1 + Math.round((x.time - 1) / (60 / 90)) * (60 / 90));
  assert.deepEqual(u.map((x) => x.beat), [0, 1, 2]);
  assert.ok(metronomeTicks(0, 100, 1, 0, 3).every((x) => !x.accent), "meter 1: no accent");
  for (const s of ["beep", "wood", "click"]) {
    const a = clickSamples(s, true, SR), b = clickSamples(s, false, SR);
    const pk = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(pk(a) > pk(b) && pk(a) <= 1.5, s);
  }
  const ctx = timedContext();
  const n = await metronome.def.create(ctx, { ...metronome.def.defaults, bpm: 300 });
  const ticks = ctx.nodes("BufferSource");
  assert.deepEqual(ticks.map((s) => s.at), [0.05], "look-ahead 0.2 s at 300 BPM: one tick (0.05), the next at 0.25");
  assert.equal(ticks[0].buffer.length, Math.round(SR * 0.05));
  const [io, bus] = ctx.nodes("Gain");
  assert.equal(n.input, io); assert.equal(n.output, io);
  assert.ok([...bus.out].some((e) => e.to === io));
  assert.ok(Math.abs(bus.gain.value - 10 ** (-12 / 20)) < 1e-12);
  n.set({ ...metronome.def.defaults, bpm: 300, volume: -6 });
  assert.ok(Math.abs(bus.gain.value - 10 ** (-6 / 20)) < 1e-12);
  n.dispose();
  // offline: every tick up front, exact
  const off = Object.assign(timedContext(), { length: SR * 2, startRendering() {} });
  const m = await metronome.def.create(off, { ...metronome.def.defaults, bpm: 120, meter: 3 });
  const at = off.nodes("BufferSource").map((s) => s.at);
  assert.deepEqual(at, [0, 1, 2, 3].map((k) => 0.05 + k * 0.5));
  const bufs = off.nodes("BufferSource").map((s) => s.buffer);
  assert.ok(bufs[0] !== bufs[1] && bufs[1] === bufs[2] && bufs[3] === bufs[0], "downbeats accented every 3");
  m.dispose();
  // tempo change re-anchors at the next unscheduled tick
  const c2 = timedContext(), r = await metronome.def.create(c2, { ...metronome.def.defaults, bpm: 120 });
  c2.currentTime = 0.4;
  r.set({ ...metronome.def.defaults, bpm: 60 });
  assert.equal(r.read().bpm, 60);
  r.dispose();
});
