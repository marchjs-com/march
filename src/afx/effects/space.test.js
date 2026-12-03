// Space and modulation effects: graphs on a fake AudioContext, set() writes, and the maths (impulse RT60, tempo sync,
// mid/side width, vibrato swing, pan automation, 3D position).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAudioContext } from "../test-context.js";
import { audioEffectDef } from "../effect.ts";
import { noteSeconds } from "../lfo.ts";
import { reverb, makeImpulse } from "./reverb.ts";
import { delay, delaySeconds, echoTail } from "./delay.ts";
import { chorus } from "./chorus.ts";
import { flanger } from "./flanger.ts";
import { phaser } from "./phaser.ts";
import { tremolo } from "./tremolo.ts";
import { vibrato, vibratoSwing } from "./vibrato.ts";
import { stereoWidth, widthMatrix } from "./stereo-width.ts";
import { autoPan, panAt } from "./auto-pan.ts";
import { spatial, toCartesian } from "./spatial.ts";

const all = [reverb, delay, chorus, flanger, phaser, tremolo, vibrato, stereoWidth, autoPan, spatial];

/** Is `to` reachable from `from` through node connections? */
function reaches(from, to) {
  const seen = new Set(), todo = [from];
  while (todo.length) {
    const n = todo.pop();
    if (n === to) return true;
    if (seen.has(n) || !n.out) continue;
    seen.add(n);
    for (const e of n.out) todo.push(e.to);
  }
  return false;
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test("every effect registers with defaults inside its ranges", () => {
  for (const m of all) {
    const d = m.def;
    assert.equal(audioEffectDef(d.type), d, d.type);
    for (const [k, spec] of Object.entries(d.params ?? {})) {
      const v = d.defaults[k];
      if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${d.type}.${k}`);
      else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${d.type}.${k} = ${v}`);
    }
  }
});

test("every graph connects input to output and disposes", async () => {
  for (const m of all) {
    for (const extra of [{}, ...(m === delay ? [{ mode: "mono" }, { mode: "stereo" }] : []), ...(m === autoPan ? [{ mode: "path", path: [{ at: 0, pan: -1 }, { at: 2, pan: 1 }] }] : []), ...(m === spatial ? [{ motion: "orbit" }] : [])]) {
      const ctx = fakeAudioContext();
      const n = await m.def.create(ctx, { ...m.def.defaults, ...extra });
      assert.ok(reaches(n.input, n.output), `${m.def.type} ${JSON.stringify(extra)}`);
      n.set({ ...m.def.defaults, ...extra }, 0.02);
      n.dispose();
      assert.equal(n.input.out.size, 0, `${m.def.type} input disconnected`);
    }
  }
});

test("makeImpulse: RT60 within 15 % of the requested decay", () => {
  const sr = 16000;
  for (const space of ["room", "hall", "plate", "cathedral"]) {
    for (const decay of [0.8, 2.5]) {
      const { left } = makeImpulse({ sampleRate: sr }, { space, decay, size: 0.5, damping: 0.5, seed: 7 });
      // Schroeder backward integration, slope fitted between −5 and −35 dB
      const edc = new Float64Array(left.length);
      let acc = 0;
      for (let i = left.length - 1; i >= 0; i--) { acc += left[i] ** 2; edc[i] = acc; }
      const db = (i) => 10 * Math.log10(edc[i] / edc[0]);
      let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
      for (let i = 0; i < left.length; i += 4) {
        const y = db(i);
        if (y > -5 || y < -35) continue;
        const x = i / sr;
        sx += x; sy += y; sxx += x * x; sxy += x * y; n++;
      }
      const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
      const rt60 = -60 / slope;
      assert.ok(Math.abs(rt60 - decay) / decay < 0.15, `${space} ${decay}s → RT60 ${rt60.toFixed(3)}`);
    }
  }
});

test("makeImpulse: deterministic for a seed, stereo width, peak 1", () => {
  const a = makeImpulse({ sampleRate: 8000 }, { space: "hall", decay: 1, seed: 3 });
  const b = makeImpulse({ sampleRate: 8000 }, { space: "hall", decay: 1, seed: 3 });
  const c = makeImpulse({ sampleRate: 8000 }, { space: "hall", decay: 1, seed: 4 });
  assert.deepEqual(a.left, b.left);
  assert.deepEqual(a.right, b.right);
  assert.notDeepEqual(a.left, c.left);
  const peak = Math.max(...a.left.map(Math.abs), ...a.right.map(Math.abs));
  assert.ok(near(peak, 1, 1e-6));
  const mono = makeImpulse({ sampleRate: 8000 }, { space: "plate", decay: 1, width: 0, seed: 3 });
  assert.deepEqual(mono.left, mono.right); // no early reflections on a plate: width 0 is exactly mono
  const spring = makeImpulse({ sampleRate: 8000 }, { space: "spring", decay: 1.5, seed: 3 });
  assert.equal(spring.left.length, Math.ceil(1.55 * 8000));
});

test("reverb: pre-delay glides without a new IR; shape changes rebuild it (debounced, cross-faded)", async () => {
  const ctx = fakeAudioContext({ sampleRate: 8000 });
  const p = { ...reverb.def.defaults, decay: 0.5 };
  const n = await reverb.def.create(ctx, p);
  const [c0, c1] = ctx.nodes("Convolver");
  await new Promise((r) => setTimeout(r, 0));
  const first = c0.buffer;
  assert.ok(first && first.length === Math.ceil(0.55 * 8000));
  n.set({ ...p, predelay: 80 }, 0);
  assert.equal(ctx.nodes("Delay")[0].delayTime.value, 0.08);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(c1.buffer, null, "pre-delay alone does not regenerate");
  n.set({ ...p, decay: 0.7 }, 0.02);
  n.set({ ...p, decay: 0.9 }, 0.02);
  assert.equal(c1.buffer, null, "debounced");
  await new Promise((r) => setTimeout(r, 220));
  assert.equal(c1.buffer.length, Math.ceil((0.9 + 0.05) * 8000), "only the last shape is built");
  assert.equal(c0.buffer, first);
  // own IR (an AudioBuffer) is used as given when damping is 0
  const ir = ctx.createBuffer(2, 400, 8000);
  n.set({ ...p, decay: 0.9, space: "own", ir, damping: 0 }, 0.02);
  await new Promise((r) => setTimeout(r, 220));
  assert.equal(c0.buffer, ir);
  assert.equal(reverb.def.tail({ ...p, space: "own", ir, predelay: 50 }), 0.05 + 0.05);
  assert.equal(reverb.def.tail({ ...p, decay: 3, predelay: 20 }), 3.02);
  n.dispose();
});

test("delay: tempo sync maths, tail, and mode routing", async () => {
  const s = (note, bpm = 120) => delaySeconds({ time: 999, sync: true, bpm, note });
  assert.ok(near(s("1/4"), 0.5)); assert.ok(near(s("1/8"), 0.25)); assert.ok(near(s("1/8d"), 0.375));
  assert.ok(near(s("1/4t"), 1 / 3)); assert.ok(near(s("1/16"), 0.125)); assert.ok(near(s("1/4", 90), 2 / 3));
  assert.ok(near(s("1/1", 30), 4)); // 8 s, clamped to the 4 s line
  assert.ok(near(delaySeconds({ time: 250, sync: false, bpm: 120, note: "1/4" }), 0.25));
  assert.ok(near(noteSeconds(100, "1/2d"), 1.8));
  assert.ok(near(echoTail(0.5, 0), 0.5));
  assert.ok(near(echoTail(0.5, 0.5), 0.5 * (Math.log(1e-3) / Math.log(0.5) + 1)));

  const ctx = fakeAudioContext();
  const n = await delay.def.create(ctx, { ...delay.def.defaults, mode: "stereo", time: 400, feedback: 0.6, spread: 0.5, highcut: 3000 });
  const [dl, dr] = ctx.nodes("Delay");
  assert.equal(dl.delayTime.value, 0.4);
  assert.ok(near(dr.delayTime.value, 0.3));
  assert.ok(ctx.nodes("Biquad").every((f) => f.frequency.value === 3000 && f.type === "lowpass"));
  const fb = () => ctx.nodes("Gain").map((g) => g.gain.value);
  const stereo = fb();
  n.set({ ...delay.def.defaults, mode: "ping-pong", time: 400, feedback: 0.6 }, 0);
  assert.equal(dr.delayTime.value, 0.4);
  assert.notDeepEqual(fb(), stereo);
  assert.equal(fb().filter((v) => near(v, 0.6)).length, 2, "ping-pong: two cross feedback gains");
});

test("stereo width: the mid/side graph equals the L/R matrix", async () => {
  assert.deepEqual(widthMatrix(0), { ll: 0.5, lr: 0.5 });
  assert.deepEqual(widthMatrix(1), { ll: 1, lr: 0 });
  assert.deepEqual(widthMatrix(2), { ll: 1.5, lr: -0.5 });
  const ctx = fakeAudioContext();
  const n = await stereoWidth.def.create(ctx, { width: 1.6, bassMono: 0 });
  const g = ctx.nodes("Gain"); // input, mid, side, sideOut, inv, lm, rm, ls, rs
  const [, , , sideOut, inv, lm, rm, ls, rs] = g;
  for (const [L, R] of [[1, 0], [0, 1], [0.3, -0.7]]) {
    const mid = lm.gain.value * L + rm.gain.value * R, side = (ls.gain.value * L + rs.gain.value * R) * sideOut.gain.value;
    const { ll, lr } = widthMatrix(1.6);
    assert.ok(near(mid + side, ll * L + lr * R), "left");
    assert.ok(near(mid + side * inv.gain.value, lr * L + ll * R), "right");
  }
  assert.ok(ctx.nodes("Biquad").every((f) => f.type === "highpass" && f.frequency.value === 1));
  n.set({ width: 0.5, bassMono: 150 }, 0);
  assert.equal(sideOut.gain.value, 0.5);
  assert.ok(ctx.nodes("Biquad").every((f) => f.frequency.value === 150));
  assert.ok(stereoWidth.def.identity({ width: 1, bassMono: 0 }));
});

test("modulation: set() writes rates, depths and swings", async () => {
  let ctx = fakeAudioContext();
  let n = await chorus.def.create(ctx, chorus.def.defaults);
  n.set({ ...chorus.def.defaults, rate: 1.5, depth: 4, delay: 20 }, 0);
  assert.ok(ctx.nodes("Oscillator").every((o) => o.frequency.value === 1.5));
  assert.ok(ctx.nodes("Delay").every((d) => near(d.delayTime.value, 0.02)));

  ctx = fakeAudioContext();
  n = await flanger.def.create(ctx, { ...flanger.def.defaults, feedback: 0 });
  const line = ctx.nodes("Delay")[0];
  const loops = () => [...line.out].length;
  const open = loops();
  n.set({ ...flanger.def.defaults, feedback: 0.7 }, 0);
  assert.equal(loops(), open + 1, "feedback loop connected only when ≠ 0");
  n.set({ ...flanger.def.defaults, feedback: 0 }, 0);
  assert.equal(loops(), open);

  ctx = fakeAudioContext();
  n = await phaser.def.create(ctx, { ...phaser.def.defaults, stages: 4 });
  const chain = (f) => { let k = 0; while (f && f.kind === "Biquad") { k++; f = [...f.out][0]?.to; } return k; };
  const head = () => [...ctx.nodes("Splitter")[0].out].map((e) => e.to).find((t) => t.kind === "Biquad");
  assert.equal(chain(head()), 4);
  n.set({ ...phaser.def.defaults, stages: 10, center: 1000, depth: 0.5 }, 0);
  assert.equal(chain(head()), 10);
  assert.ok(ctx.nodes("Biquad").every((f) => f.frequency.value === 1000));

  ctx = fakeAudioContext();
  n = await tremolo.def.create(ctx, { ...tremolo.def.defaults, depth: 0.6 });
  const amps = ctx.nodes("Gain").filter((g) => near(g.gain.value, 0.7));
  assert.equal(amps.length, 2, "gain swings 1 … 0.4 around 0.7");
  n.set({ ...tremolo.def.defaults, depth: 1, shape: "square-soft", spread: 180 }, 0);
  assert.equal(amps[0].gain.value, 0.5);

  // vibrato: the delay swing gives a pitch ratio of exactly 2^(cents/1200) at the steepest point
  const A = vibratoSwing(50, 6);
  assert.ok(near(1 + 2 * Math.PI * 6 * A, 2 ** (50 / 1200), 1e-12));
  ctx = fakeAudioContext();
  n = await vibrato.def.create(ctx, { ...vibrato.def.defaults, depth: 50, rate: 6 });
  assert.ok(ctx.nodes("Gain").some((g) => near(g.gain.value, A)));
  assert.ok(vibrato.def.identity({ ...vibrato.def.defaults, depth: 0 }));
});

test("auto-pan: LFO tempo sync and path automation", async () => {
  const path = [{ at: 2, pan: 1 }, { at: 0, pan: -1 }, { at: 4, pan: 0 }];
  assert.equal(panAt(path, -1), -1); assert.equal(panAt(path, 1), 0); assert.equal(panAt(path, 3), 0.5); assert.equal(panAt(path, 9), 0);
  let ctx = fakeAudioContext();
  let n = await autoPan.def.create(ctx, { ...autoPan.def.defaults, sync: true, bpm: 120, note: "1/2" });
  assert.equal(ctx.nodes("Oscillator")[0].frequency.value, 1, "one swing per half note at 120 bpm = 1 Hz");
  ctx = fakeAudioContext();
  ctx.currentTime = 10;
  n = await autoPan.def.create(ctx, { ...autoPan.def.defaults, mode: "path", path, origin: 9 });
  const ev = ctx.nodes("StereoPanner")[0].pan.events;
  assert.deepEqual(ev[ev.length - 3], ["set", 0, 10]);       // 1 s into the path: halfway from −1 to 1
  assert.deepEqual(ev[ev.length - 2], ["lin", 1, 11]);
  assert.deepEqual(ev[ev.length - 1], ["lin", 0, 13]);
  assert.equal(ctx.nodes("Gain")[0].gain.value, 0, "LFO off in path mode");
  n.dispose();
});

test("spatial: azimuth / elevation / distance → position, orbit drives X/Z", async () => {
  const c = (a, e, d) => Object.values(toCartesian(a, e, d)).map((v) => Math.round(v * 1e9) / 1e9 + 0);
  assert.deepEqual(c(0, 0, 2), [0, 0, -2]);
  assert.deepEqual(c(90, 0, 2), [2, 0, 0]);
  assert.deepEqual(c(0, 90, 3), [0, 3, 0]);
  assert.deepEqual(c(180, 0, 1), [0, 0, 1]);
  const ctx = fakeAudioContext();
  const n = await spatial.def.create(ctx, { ...spatial.def.defaults, azimuth: -90, distance: 3 });
  const pan = ctx.nodes("Panner")[0];
  assert.equal(pan.panningModel, "HRTF");
  assert.ok(near(pan.positionX.value, -3) && near(pan.positionZ.value, 0, 1e-12));
  n.set({ ...spatial.def.defaults, azimuth: -90, distance: 3, elevation: 0, motion: "orbit", rate: 0.25 }, 0);
  assert.equal(pan.positionX.value, 0);
  const swing = ctx.nodes("Gain").filter((g) => Math.abs(g.gain.value) === 3);
  assert.equal(swing.length, 2, "x and z swings of radius 3");
  assert.ok(ctx.nodes("Oscillator").filter((o) => !o.stopped).every((o) => o.frequency.value === 0.25));
});
