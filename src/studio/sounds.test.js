import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";
installDom({ url: "http://localhost/" });
const S = await import("./sounds.ts");
const { manualClock, step } = await import("../motion/engine/clock.ts");

// ------------------------------------------------------------------ a tiny fake Web Audio context (records what happens)
class Param {
  constructor(v = 0) { this.value = v; this.events = []; }
  setValueAtTime(v, t) { this.events.push(["set", v, t]); this.value = v; return this; }
  linearRampToValueAtTime(v, t) { this.events.push(["ramp", v, t]); return this; }
  cancelScheduledValues(t) { this.events.push(["cancel", t]); return this; }
  setValueCurveAtTime(c, t, d) { this.events.push(["curve", c.length, t, d]); return this; }
}
class Node {
  constructor(ctx) { this.context = ctx; this.out = []; }
  connect(n) { this.out.push(n); return n; }
  disconnect() { this.out = []; }
}
class Source extends Node {
  constructor(ctx) { super(ctx); this.started = null; this.stopped = null; this.playbackRate = new Param(1); this.frequency = new Param(440); ctx.sources.push(this); }
  start(t = 0, ...more) { this.started = [t, ...more]; }
  stop(t = 0) { this.stopped = t; }
}
function fakeCtx(rate = 8000) {
  const ctx = {
    sampleRate: rate, currentTime: 0, sources: [], destination: null,
    createBuffer: (ch, len, r) => { const data = Array.from({ length: ch }, () => new Float32Array(len)); return { numberOfChannels: ch, length: len, sampleRate: r, duration: len / r, getChannelData: (i) => data[i] }; },
    createBufferSource: () => Object.assign(new Source(ctx), { buffer: null, loop: false }),
    createOscillator: () => Object.assign(new Source(ctx), { type: "sine" }),
    createGain: () => Object.assign(new Node(ctx), { gain: new Param(1) }),
    createBiquadFilter: () => Object.assign(new Node(ctx), { type: "lowpass", frequency: new Param(350), Q: new Param(1) }),
    createChannelMerger: () => new Node(ctx),
    createStereoPanner: () => Object.assign(new Node(ctx), { pan: new Param(0) }),
  };
  ctx.destination = new Node(ctx);
  return ctx;
}
const peak = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (d) => Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length);

test("renderSound: every one-shot renders, normalized to its volume, deterministic, silent at the end", () => {
  for (const name of S.ONE_SHOTS) {
    const d = S.renderSound(name, {}, 8000);
    assert.ok(d.length > 10, name);
    assert.ok(Math.abs(peak(d) - 0.8) < 1e-3, `${name} peak ${peak(d)}`);
    assert.ok(Math.abs(d.at(-1)) < 0.05, `${name} fades out`);
    assert.deepEqual(S.renderSound(name, {}, 8000), d, `${name} is deterministic`);
  }
  assert.equal(S.renderSound("whoosh", { duration: 1 }, 8000).length, 8000);
  assert.ok(Math.abs(peak(S.renderSound("pop", { volume: 0.3 }, 8000)) - 0.3) < 1e-3);
  // a whoosh up is brighter at its end than at its start; down the other way
  const zc = (d) => { let n = 0; for (let i = 1; i < d.length; i++) if ((d[i] >= 0) !== (d[i - 1] >= 0)) n++; return n; };
  const up = S.renderSound("whoosh", { direction: "up" }, 16000), down = S.renderSound("whoosh", { direction: "down" }, 16000);
  const half = (d, a) => d.subarray(Math.floor(d.length * a), Math.floor(d.length * (a + 0.25)));
  assert.ok(zc(half(up, 0.6)) > zc(half(up, 0.15)));
  assert.ok(zc(half(down, 0.15)) > zc(half(down, 0.6)));
  assert.notDeepEqual(S.renderSound("toggle", { on: true }, 8000), S.renderSound("toggle", { on: false }, 8000));
});

test("oneShot: rendered once per context and options, played into a destination", () => {
  const ctx = fakeCtx();
  const a = S.pop(ctx), b = S.pop(ctx), c = S.pop(ctx, { pitch: 300 });
  assert.equal(a.buffer, b.buffer, "cached");
  assert.notEqual(a.buffer, c.buffer);
  const dest = new Node(ctx);
  const src = a.play(1.5, { destination: dest, volume: 0.5 });
  assert.deepEqual(src.started, [1.5]);
  assert.equal(src.out[0].gain.value, 0.5);
  assert.equal(src.out[0].out[0], dest);
  assert.equal(S.success(ctx).play().out[0], ctx.destination);
});

test("noise: seamless loops; pink and brown are darker than white; start / set / stop on the audio clock", () => {
  const n = 16000, white = S.noiseSamples("white", n), pink = S.noiseSamples("pink", n), brown = S.noiseSamples("brown", n);
  const roughness = (d) => { let s = 0; for (let i = 1; i < d.length; i++) s += Math.abs(d[i] - d[i - 1]); return s / d.length / (rms(d) || 1); };
  assert.ok(roughness(white) > roughness(pink) && roughness(pink) > roughness(brown));
  for (const d of [white, pink, brown]) assert.ok(Math.abs(d[0] - d.at(-1)) < 4 * rms(d), "the loop point is continuous");
  const ctx = fakeCtx(), layer = S.noise(ctx, "pink", { gain: 0.4 });
  assert.equal(layer.playing(), false);
  layer.start(1);
  assert.equal(layer.playing(), true);
  assert.equal(ctx.sources[0].loop, true);
  assert.deepEqual(layer.output.gain.events.at(-1), ["ramp", 0.4, 1]);
  layer.set(0.2);
  assert.deepEqual(layer.output.gain.events.at(-1).slice(0, 2), ["ramp", 0.2]);
  ctx.currentTime = 5; layer.stop(2);
  assert.equal(layer.playing(), false);
  assert.ok(ctx.sources[0].stopped >= 7);
});

test("ambient: every soundscape bakes its loops and plays them; intensity glides the gain (and opens the rain)", () => {
  const ctx = fakeCtx(8000);
  for (const kind of S.AMBIENTS) {
    const a = S.ambient(ctx, kind, { intensity: 0.5 });
    a.start();
    const mine = ctx.sources.filter((s) => s.stopped == null);
    assert.ok(mine.length >= 2, `${kind} has layers`);
    for (const s of mine) { assert.ok(s.buffer.length > 1000, kind); assert.ok(peak(s.buffer.getChannelData(0)) > 0, `${kind} is not silent`); }
    a.stop(0);
  }
  const rain = S.ambient(ctx, "rain", { intensity: 0.2 });
  rain.start(0);
  rain.set(1);
  assert.equal(rain.intensity(), 1);
  assert.deepEqual(rain.output.gain.events.at(-1).slice(0, 2), ["ramp", 1]);
});

test("binaural: left base, right base + beat through a stereo merger; presets", () => {
  const ctx = fakeCtx(), b = S.binaural(ctx, { base: 200, preset: "theta" });
  b.start();
  const [l, r] = ctx.sources;
  assert.equal(l.frequency.value, 200); assert.equal(r.frequency.value, 206);
  assert.equal(b.beat(), 6);
  b.set({ preset: "gamma" });
  assert.equal(b.beat(), 40);
  assert.deepEqual(r.frequency.events.at(-1).slice(0, 2), ["ramp", 240]);
  assert.equal(S.BINAURAL_PRESETS.alpha, 10);
});

test("granular: grains scheduled ahead on the frame clock, windowed, spread; the head moves unless frozen", () => {
  manualClock(true);
  const ctx = fakeCtx(8000), buf = ctx.createBuffer(1, 8000 * 4, 8000), grains = [];
  buf.getChannelData(0).set(S.renderPadTone(8000, 4));
  const g = S.granular(ctx, buf, { density: 50, grainSize: 0.1, spread: 1, position: 0.25, random: S.seeded(5), onGrain: (x) => grains.push(x) });
  g.start();
  const first = grains.length;
  assert.ok(first >= 4, `grains for the lookahead: ${first}`);
  assert.ok(grains.every((x) => x.at <= 0.13 && Math.abs(x.pan) <= 1));
  assert.ok(grains.some((x) => x.pan < -0.1) && grains.some((x) => x.pan > 0.1), "spread over both sides");
  assert.ok(ctx.sources.every((s) => s.stopped > s.started[0]));
  ctx.currentTime = 0.4; step(16);
  assert.ok(grains.length > first, "the frame clock schedules more");
  assert.ok(g.head() > 0.25, "the head moved on");
  g.set({ freeze: true, position: 0.6 });
  ctx.currentTime = 0.8; step(16);
  assert.equal(g.head(), 0.6, "frozen");
  g.stop(0);
  const n = grains.length;
  ctx.currentTime = 1.2; step(16);
  assert.equal(grains.length, n, "nothing after stop");
  manualClock(false);
});

test("sleepTimer: counts down, fades the gain on the audio clock, ends; cancel restores", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const ctx = fakeCtx(), gain = ctx.createGain(); gain.gain.value = 0.8;
    let ended = 0;
    const t = S.sleepTimer(1, { gain, fade: 20, onEnd: () => ended++ });
    assert.equal(t.total, 60);
    assert.equal(t.remaining(), 60);
    assert.deepEqual(gain.gain.events.slice(1), [["set", 0.8, 40], ["ramp", 0, 60]]);
    mock.timers.tick(30_000);
    assert.equal(t.remaining(), 30);
    assert.ok(Math.abs(t.progress() - 0.5) < 1e-9);
    mock.timers.tick(30_000);
    assert.equal(t.remaining(), 0);
    assert.equal(t.running(), false);
    assert.equal(ended, 1);
    const u = S.sleepTimer(5, { gain });
    mock.timers.tick(2000);
    u.cancel();
    assert.equal(u.running(), false);
    assert.equal(gain.gain.events.at(-1)[0], "set");
    mock.timers.tick(400_000);
    assert.equal(ended, 1, "a cancelled timer never ends");
  } finally { mock.timers.reset(); }
});
