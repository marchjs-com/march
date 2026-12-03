// Playback time effects with a fake <video> and a hand-driven engine clock: ramp rates, native vs seek-stepping
// rates, restore on stop, the frame ring's bounds (count and bytes), reverse order, boomerang ping-pong, cleanup
// (every ImageBitmap closed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { manualClock, step } from "../motion/engine/clock.ts";
import { rampRate, speedRamp, slowMotion, timeLapse, reverse, boomerang } from "./time.ts";

manualClock(true);

const fakeVideo = (o = {}) => {
  const ls = new Map();
  return {
    currentTime: 0, duration: 10, paused: true, ended: false, seeking: false, loop: false, muted: false,
    playbackRate: 1, preservesPitch: false, videoWidth: 1920, videoHeight: 1080, readyState: 4,
    seeks: 0,
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; },
    addEventListener(t, f) { ls.set(t, f); },
    removeEventListener(t, f) { if (ls.get(t) === f) ls.delete(t); },
    fire(t) { ls.get(t)?.(); },
    listeners: ls,
    ...o,
  };
};
// a seek counter on currentTime writes
const counted = (v) => {
  let t = v.currentTime;
  Object.defineProperty(v, "currentTime", { get: () => t, set: (x) => { t = x; v.seeks++; }, configurable: true });
  return v;
};

let open = 0, made = 0;
globalThis.createImageBitmap = async (src, opts = {}) => {
  made++; open++;
  let closed = false;
  return { width: opts.resizeWidth ?? src.videoWidth, height: opts.resizeHeight ?? src.videoHeight, t: src.currentTime, close() { if (!closed) { closed = true; open--; } } };
};
// the stub resolves within a few microtasks (no timers: fast on a loaded machine)
const flush = async () => { for (let i = 0; i < 6; i++) await null; };
// play the fake video forward one frame at a time, letting each async capture resolve
const playFrames = async (v, n, fps = 30) => {
  for (let i = 0; i < n; i++) { v.currentTime += 1 / fps; step(1000 / fps); await flush(); }
};

test("rampRate eases between points and holds outside", () => {
  const r = [{ at: 1, rate: 1 }, { at: 3, rate: 0.25 }, { at: 4, rate: 2, ease: (t) => t }];
  assert.equal(rampRate(r, 0), 1);
  assert.equal(rampRate(r, 1), 1);
  assert.equal(rampRate(r, 2), 0.625); // smoothstep(0.5) = 0.5
  assert.ok(rampRate(r, 1.2) > 0.9, "eases out of the first point");
  assert.equal(rampRate(r, 3.5), 1.125); // linear on the last stretch
  assert.equal(rampRate(r, 9), 2);
  assert.equal(rampRate([], 5), 1);
});

test("speedRamp sets playbackRate from media time with pitch kept, and restores on stop", () => {
  const v = fakeVideo({ playbackRate: 1.5 });
  v.paused = false;
  const c = speedRamp(v, [{ at: 2, rate: 0.5 }, { at: 0, rate: 1 }]);
  assert.equal(v.playbackRate, 1);
  assert.equal(v.preservesPitch, true);
  v.currentTime = 1; step(16);
  assert.equal(v.playbackRate, 0.75);
  v.currentTime = 5; step(16);
  assert.equal(v.playbackRate, 0.5);
  c.stop();
  assert.equal(v.playbackRate, 1.5);
  assert.equal(v.preservesPitch, false);
  v.currentTime = 1; step(16);
  assert.equal(v.playbackRate, 1.5, "no longer driven");
});

test("slowMotion is native down to 1/16, steps by seeking below; timeLapse seeks above 4 and mutes", () => {
  const v = fakeVideo();
  v.paused = false;
  const s = slowMotion(v, 0.25);
  assert.equal(v.playbackRate, 0.25);
  assert.equal(s.stepping, false);
  s.set(3); assert.equal(s.rate, 1, "slow motion never speeds up");
  s.stop();

  const t = counted(fakeVideo());
  t.paused = false;
  const tl = timeLapse(t, 10);
  assert.equal(tl.stepping, true);
  assert.equal(t.paused, true, "the element is paused while stepped");
  assert.equal(t.muted, true);
  for (let i = 0; i < 30; i++) step(1000 / 60);
  assert.ok(Math.abs(t.currentTime - 5) < 0.01, `0.5 s at 10× → 5 s (${t.currentTime})`);
  assert.ok(t.seeks >= 30);
  // a seek still in flight: no new seek this frame
  t.seeking = true; const n = t.seeks; step(16); assert.equal(t.seeks, n); t.seeking = false;
  // past the end: stops at the end
  for (let i = 0; i < 120; i++) step(1000 / 60);
  assert.equal(t.currentTime, 10);
  tl.set(2);
  assert.equal(tl.stepping, false);
  assert.equal(t.playbackRate, 2);
  tl.stop();
  assert.equal(t.muted, false);
  assert.equal(t.playbackRate, 1);

  const crawl = counted(fakeVideo({ currentTime: 2 }));
  crawl.paused = false;
  const sm = slowMotion(crawl, 0.02);
  assert.equal(sm.stepping, true);
  for (let i = 0; i < 60; i++) step(1000 / 60);
  assert.ok(Math.abs(crawl.currentTime - 2.02) < 1e-6, `${crawl.currentTime}`);
  sm.stop();
  assert.equal(crawl.paused, false, "playing again after stop");
});

test("reverse: a bounded ring (frames and bytes), presented backwards, every bitmap closed", async () => {
  open = 0; made = 0;
  const v = fakeVideo();
  v.paused = false;
  const changes = [];
  const rev = reverse(v, { seconds: 1, fps: 30, maxWidth: 480, onChange: () => changes.push(1) });
  assert.equal(rev.frame(), v, "the live video while capturing");
  await playFrames(v, 50);
  assert.equal(rev.count, 30, "seconds × fps");
  assert.equal(rev.bytes, 30 * 480 * 270 * 4, "scaled to maxWidth");
  assert.equal(open, 30, "evicted frames are closed");
  v.fire("ended");
  assert.equal(rev.state, "play");
  assert.equal(v.paused, true);
  const times = [];
  for (let i = 0; i < 40; i++) { times.push(rev.frame().t); step(1000 / 30); }
  assert.ok(Math.abs(times[0] - 50 / 30) < 1e-9, "starts at the newest");
  for (let i = 1; i < times.length; i++) assert.ok(times[i] <= times[i - 1], "never moves forward");
  assert.ok(Math.abs(times.at(-1) - 21 / 30) < 1e-9, "ends at the oldest kept");
  assert.equal(rev.state, "done");
  assert.ok(changes.length >= 29);
  rev.stop();
  assert.equal(open, 0);
  assert.equal(rev.count, 0);
  assert.equal(rev.frame(), v);
  assert.equal(v.listeners.size, 0);
});

test("reverse: the byte cap bounds the ring below seconds × fps; loop restarts from the newest", async () => {
  open = 0;
  const v = fakeVideo({ videoWidth: 100, videoHeight: 100 });
  v.paused = false;
  const rev = reverse(v, { seconds: 10, fps: 30, maxBytes: 100 * 100 * 4 * 12, loop: true });
  await playFrames(v, 40);
  assert.equal(rev.count, 12);
  assert.equal(rev.bytes, 12 * 40000);
  rev.play();
  const seen = [];
  for (let i = 0; i < 30; i++) { seen.push(rev.frame().t); step(1000 / 30); }
  assert.ok(seen.some((t, i) => i > 0 && t > seen[i - 1]), "jumped back to the newest");
  assert.equal(rev.state, "play");
  rev.stop();
  assert.equal(open, 0);
});

test("boomerang: plays its stretch back and forth once the ring is full; capture throttled to fps", async () => {
  open = 0; made = 0;
  const v = fakeVideo();
  v.paused = false;
  const b = boomerang(v, { seconds: 0.5, fps: 10 });
  await playFrames(v, 30, 60); // 60 fps video, kept at 10 fps
  assert.equal(b.state, "play", "started when full");
  assert.equal(b.count, 5);
  assert.ok(made <= 6, `throttled: ${made} captures`);
  const t = [];
  for (let i = 0; i < 60; i++) { t.push(b.frame().t); step(1000 / 60); }
  const ups = t.filter((x, i) => i > 0 && x > t[i - 1]).length, downs = t.filter((x, i) => i > 0 && x < t[i - 1]).length;
  assert.ok(ups > 0 && downs > 0, "both directions");
  b.stop();
  assert.equal(open, 0);
});

test("capture prefers requestVideoFrameCallback", async () => {
  open = 0;
  const v = fakeVideo();
  let cb = null, cancelled = false;
  v.requestVideoFrameCallback = (f) => { cb = f; return 1; };
  v.cancelVideoFrameCallback = () => { cancelled = true; };
  const rev = reverse(v, { fps: 30 });
  for (let i = 1; i <= 5; i++) { const f = cb; cb = null; f(0, { mediaTime: i / 30 }); await flush(); }
  assert.equal(rev.count, 5);
  rev.play();
  assert.equal(cancelled, true);
  rev.stop();
  assert.equal(open, 0);
});
