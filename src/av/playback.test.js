// march/av/playback: gapless, crossfade, sleep timer, resume position, media keys, Media Session.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { manualClock, step } = await import("../motion/engine/clock.ts");
const { mediaPlayer, queue } = await import("./index.ts");
const { gapless, crossfade, fadeCurve, sleepTimer, resumePosition, mediaKeys, mediaSession } = await import("./playback.ts");
manualClock(true);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// fake media elements: document.createElement("audio") gives one too, so the helpers' spare elements are fakes
const create = document.createElement.bind(document);
function fakeMedia(tag = "audio", duration = 10) {
  const el = create(tag);
  Object.assign(el, { currentTime: 0, duration, paused: true, volume: 1, muted: false, playbackRate: 1, currentSrc: "", buffered: { length: 0 }, error: null, preload: "" });
  const fire = (t) => el.dispatchEvent(new Event(t));
  el.play = () => { el.paused = false; fire("play"); fire("playing"); return Promise.resolve(); };
  el.pause = () => { if (el.paused) return; el.paused = true; fire("pause"); };
  el.load = () => {};
  Object.defineProperty(el, "src", { get() { return el.getAttribute("src") ?? ""; }, set(v) { el.setAttribute("src", v); el.currentSrc = v; } });
  el.fire = fire;
  return el;
}
document.createElement = (tag) => (tag === "audio" || tag === "video" ? fakeMedia(tag) : create(tag));
const items = (n) => Array.from({ length: n }, (_, i) => ({ src: `${i}.mp3`, title: `T${i}`, artist: "March", cover: `c${i}.png` }));

test("fadeCurve: ends at 0 and 1; equal power holds the sum of squares", () => {
  for (const c of ["linear", "equal-power", "s-curve", "exp"]) { assert.equal(fadeCurve(c, 0), 0); assert.ok(Math.abs(fadeCurve(c, 1) - 1) < 1e-9); }
  const a = fadeCurve("equal-power", 0.3), b = fadeCurve("equal-power", 0.7);
  assert.ok(Math.abs(a * a + b * b - 1) < 1e-9);
  assert.ok(fadeCurve("exp", 0.5) < 0.05);
});

test("gapless: the next item loads into a spare element before the end and is swapped in", async () => {
  const el = fakeMedia();
  const p = mediaPlayer(el, { manager: false });
  const q = queue(items(3));
  const g = gapless(p, q, { preload: 5 });
  assert.equal(el.getAttribute("src"), "0.mp3");
  el.fire("loadedmetadata");
  await p.play();
  el.currentTime = 4; step(16);
  el.currentTime = 6; step(16);
  el.currentTime = 10; el.fire("ended");
  const next = p.element();
  assert.notEqual(next, el, "element swapped");
  assert.equal(next.getAttribute("src"), "1.mp3");
  assert.equal(p.item().src, "1.mp3");
  assert.equal(next.paused, false, "plays on");
  assert.equal(p.playing(), true);
  assert.equal(q.index(), 1);
  g.dispose(); p.dispose();
});

test("crossfade: the next item starts in the last seconds, volumes cross, then it becomes the player's", async () => {
  const el = fakeMedia();
  const p = mediaPlayer(el, { manager: false });
  const q = queue(items(2));
  const x = crossfade(p, q, { duration: 2, curve: "equal-power" });
  el.fire("loadedmetadata");
  await p.play();
  el.currentTime = 7; step(16);
  assert.equal(x.fading(), null);
  el.currentTime = 8; step(16);
  assert.equal(x.fading(), 0);
  el.currentTime = 9; step(16);
  assert.ok(Math.abs(x.fading() - 0.5) < 1e-9);
  assert.ok(Math.abs(el.volume - Math.SQRT1_2) < 1e-6, `out ${el.volume}`);
  el.currentTime = 10; step(16);
  const b = p.element();
  assert.notEqual(b, el);
  assert.equal(b.getAttribute("src"), "1.mp3");
  assert.equal(p.item().src, "1.mp3");
  assert.equal(el.paused, true, "old one stopped");
  assert.equal(x.fading(), null);
  assert.equal(p.level(), 1);
  x.dispose(); p.dispose();
});

test("sleepTimer: minutes stop the player; end of item fades and stops before the end", async () => {
  const p = mediaPlayer(null, { duration: 600, manager: false });
  await p.play();
  const s = sleepTimer(p, { minutes: 0.002, fade: 0 });
  assert.equal(s.active(), true);
  assert.ok(s.remaining() > 0 && s.remaining() <= 0.12);
  await wait(320);
  assert.equal(s.active(), false);
  assert.equal(p.playing(), false);
  s.dispose();

  p.seek(598);
  await p.play();
  const e = sleepTimer(p, { endOfItem: true, fade: 1 });
  for (let i = 0; i < 15; i++) step(100);
  assert.ok(p.level() < 1 && p.level() > 0, `fading: ${p.level()}`);
  for (let i = 0; i < 10; i++) step(100);
  assert.equal(p.playing(), false);
  assert.ok(p.time() < 600, "stopped before the end");
  assert.equal(p.level(), 1, "volume back for next time");
  e.dispose(); p.dispose();
});

test("resumePosition: saved per item id, restored on the next load, forgotten when finished", async () => {
  const a = mediaPlayer({ src: "ep1.mp3", id: "ep1", duration: 600 }, { manager: false });
  const r = resumePosition(a, { minimum: 10 });
  await a.play();
  a.seek(120);
  a.pause();
  assert.equal(r.saved(), 120);
  r.dispose(); a.dispose();
  const b = mediaPlayer(null, { manager: false });
  const r2 = resumePosition(b);
  b.load({ src: "ep1.mp3", id: "ep1", duration: 600 });
  assert.equal(b.time(), 120);
  b.seek(5);
  await b.play(); b.pause();
  assert.equal(r2.saved("ep1"), null, "under the minimum: forgotten");
  r2.dispose(); b.dispose();
});

test("mediaKeys: the usual keys; inputs, focused controls and other areas are left alone", async () => {
  const box = create("div"), inside = create("div"), input = create("input"), button = create("button"), out = create("div");
  box.append(inside, button);
  document.body.append(box, input, out);
  const p = mediaPlayer(null, { duration: 100, manager: false });
  let full = 0;
  const k = mediaKeys(p, { target: box, onFullscreen: () => full++ });
  const press = (key, on = inside) => on.dispatchEvent(new Event("keydown", { key, bubbles: true, cancelable: true }));
  press(" ");
  assert.equal(p.playing(), true);
  press("k");
  assert.equal(p.playing(), false);
  press("ArrowRight"); press("l");
  assert.equal(p.time(), 15);
  press("j");
  assert.equal(p.time(), 5);
  press("5");
  assert.equal(p.time(), 50);
  press("ArrowDown");
  assert.ok(Math.abs(p.volume() - 0.95) < 1e-9);
  press("m");
  assert.equal(p.muted(), true);
  press(">");
  assert.equal(p.rate(), 1.25);
  press("<"); press("<");
  assert.equal(p.rate(), 0.75);
  press(".");
  assert.ok(Math.abs(p.time() - (50 + 1 / 30)) < 1e-9);
  press("f");
  assert.equal(full, 1);
  press(" ", input);
  press(" ", out);
  press(" ", button);
  assert.equal(p.playing(), false, "input, outside and a focused button keep Space");
  k.dispose();
  press(" ");
  assert.equal(p.playing(), false, "unbound");
  p.dispose();
});

test("mediaSession: metadata, state, action handlers, position; a no-op without it", async () => {
  assert.doesNotThrow(() => mediaSession(mediaPlayer(null, { manager: false })).dispose());
  const handlers = {}, positions = [];
  const ms = { metadata: null, playbackState: "none", setActionHandler: (n, fn) => { handlers[n] = fn; }, setPositionState: (s) => positions.push(s) };
  const prev = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { mediaSession: ms }, configurable: true });
  try {
    const q = queue(items(2).map((x) => ({ ...x, duration: 100 })));
    const p = mediaPlayer(q.current(), { manager: false });
    const s = mediaSession(p, q);
    assert.equal(ms.metadata.title, "T0");
    assert.equal(ms.metadata.artwork[0].src, "c0.png");
    handlers.play();
    assert.equal(ms.playbackState, "playing");
    handlers.seekto({ seekTime: 42 });
    assert.equal(p.time(), 42);
    handlers.seekbackward({});
    assert.equal(p.time(), 32);
    assert.deepEqual(positions.at(-1), { duration: 100, playbackRate: 1, position: 32 });
    handlers.nexttrack();
    assert.equal(q.index(), 1);
    handlers.pause();
    assert.equal(ms.playbackState, "paused");
    s.dispose();
    assert.equal(handlers.play, null);
    assert.equal(ms.metadata, null);
    p.dispose();
  } finally { if (prev) Object.defineProperty(globalThis, "navigator", prev); else delete globalThis.navigator; }
});
