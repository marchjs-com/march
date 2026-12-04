import { test } from "node:test";
import assert from "node:assert/strict";
const { musicClock, tapTempo } = await import("./clock.ts");
const { manualClock, step } = await import("../motion/engine/clock.ts");
const { motion } = await import("../motion/engine/motion.ts");

manualClock(true);
// a fake audio context: time moves only when the test says so
const fakeCtx = () => ({ currentTime: 0 });
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("musicClock: steps are scheduled ahead with exact audio times; the position follows what is audible", () => {
  const ctx = fakeCtx();
  const clock = musicClock(ctx, { bpm: 120, lookahead: 0.1 });
  const steps = [], beats = [];
  clock.onStep((s, time) => steps.push([s, time]));
  clock.onBeat((beat, bar, time) => beats.push([beat, bar, time]));
  clock.start(0);
  // 120 bpm, sixteenths: a step is 0.125 s; the window [0, 0.1) holds step 0 only
  assert.equal(clock.stepDuration(), 0.125);
  assert.deepEqual(steps, [[0, 0]]);
  ctx.currentTime = 0.3; step(16);
  assert.deepEqual(steps.map((s) => s[0]), [0, 1, 2, 3]);
  assert.ok(steps.every(([s, t]) => near(t, s * 0.125)), "sample-accurate times, not frame times");
  assert.equal(clock.position().tick, 2, "the position is the last step whose time has come");
  for (let t = 0.4; t < 2.1; t += 0.1) { ctx.currentTime = t; step(16); }
  // bar 1 starts at 2 s (16 steps)
  assert.deepEqual(beats.slice(0, 5).map((b) => [b[0], b[1]]), [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1]]);
  assert.equal(clock.position().bar, 1);
  clock.stop();
  assert.equal(clock.playing(), false);
  const before = steps.length; ctx.currentTime = 3; step(16);
  assert.equal(steps.length, before, "stopped: nothing more");
  clock.dispose();
});

test("musicClock: swing delays every second sixteenth; tempo, signature and steps change live", () => {
  const ctx = fakeCtx();
  const clock = musicClock(ctx, { bpm: 60, swing: 1, lookahead: 0.6 });
  const times = [];
  clock.onStep((_s, t) => times.push(t));
  clock.start(0);
  // 60 bpm: a step is 0.25 s; odd steps late by half a step
  assert.ok(near(times[0], 0) && near(times[1], 0.25 + 0.125) && near(times[2], 0.5), String(times));
  clock.stop();
  clock.set({ bpm: 90, signature: [9, 8], swing: 0 });
  assert.deepEqual(clock.signature(), [9, 8]);
  assert.equal(clock.steps(), 2, "a /8 beat holds two sixteenths");
  clock.set({ steps: 3 });
  assert.equal(clock.steps(), 3);
  clock.setBpm(1000); assert.equal(clock.bpm(), 400, "clamped");
  clock.dispose();
});

test("musicClock: a count-in plays beats with negative bars and no steps, then bar 0", () => {
  const ctx = fakeCtx();
  const clock = musicClock(ctx, { bpm: 120, signature: [4, 4], lookahead: 0.05 });
  const beats = [], steps = [];
  clock.onBeat((beat, bar) => beats.push(`${bar}:${beat}`));
  clock.onStep((s) => steps.push(s));
  const t0 = clock.countIn(1, 0);
  assert.equal(t0, 2, "one bar of 4/4 at 120 bpm");
  for (let t = 0.1; t <= 2.1; t += 0.1) { ctx.currentTime = t; step(16); }
  assert.deepEqual(beats.slice(0, 5), ["-1:0", "-1:1", "-1:2", "-1:3", "0:0"]);
  assert.equal(steps[0], 0);
  assert.equal(clock.position().counting, false);
  clock.dispose();
});

test("musicClock: a late wake-up skips missed steps instead of a burst; global animation pause does not stop it", () => {
  const ctx = fakeCtx();
  const clock = musicClock(ctx, { bpm: 120, lookahead: 0.1 });
  const steps = [];
  clock.onStep((s) => steps.push(s));
  clock.start(0);
  motion?.pauseAll?.();
  ctx.currentTime = 10; step(16);
  assert.ok(steps.length < 6, `no burst: ${steps.length}`);
  assert.ok(steps.at(-1) >= 80, "caught up to now");
  motion?.resumeAll?.();
  clock.dispose();
});

test("musicClock: no context: a silent wall clock", () => {
  const clock = musicClock(null, { bpm: 100 });
  clock.start();
  assert.equal(clock.playing(), true);
  clock.dispose();
  assert.equal(clock.playing(), false);
});

test("tapTempo and clock.tap: the average of the last taps, reset after a pause", () => {
  const tp = tapTempo();
  assert.equal(tp.tap(0), null);
  assert.equal(tp.tap(500), 120);
  assert.equal(tp.tap(1000), 120);
  assert.equal(tp.tap(5000), null, "a long pause starts over");
  const clock = musicClock({ currentTime: 0 });
  clock.tap(0); clock.tap(600); clock.tap(1200);
  assert.equal(clock.bpm(), 100);
  clock.dispose();
});
