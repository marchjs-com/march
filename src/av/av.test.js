// march/av: mediaPlayer (virtual and with an element), queue, connectQueue, time helpers, repeatEach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { manualClock, step } = await import("../motion/engine/clock.ts");
const { mediaPlayer, queue, connectQueue, formatTime, parseTime, parseMoment, momentUrl, repeatEach, isMediaPlayer } = await import("./index.ts");
manualClock(true);
const frames = (n, ms = 100) => { for (let i = 0; i < n; i++) step(ms); };
const near = (a, b, eps = 0.02) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const flush = () => Promise.resolve();

/** A fake <audio>: fires the events a real one would for play / pause / ended. */
export function fakeMedia(tag = "audio", duration = 100) {
  const el = document.createElement(tag);
  Object.assign(el, { currentTime: 0, duration, paused: true, ended: false, volume: 1, muted: false, playbackRate: 1, currentSrc: "", buffered: { length: 0 }, error: null });
  const fire = (t) => el.dispatchEvent(new Event(t));
  el.play = async () => { el.paused = false; fire("play"); fire("playing"); };
  el.pause = () => { if (el.paused) return; el.paused = true; fire("pause"); };
  el.load = () => {};
  Object.defineProperty(el, "src", { get() { return el.getAttribute("src") ?? ""; }, set(v) { el.setAttribute("src", v); el.currentSrc = v; } });
  el.fire = fire;
  return el;
}

test("virtual player: time runs on the clock up to duration, then ended; play again restarts", async () => {
  const p = mediaPlayer(null, { duration: 3, manager: false });
  const seen = [];
  p.on("ended", () => seen.push("ended"));
  assert.equal(p.virtual(), true);
  assert.equal(p.duration(), 3);
  await p.play();
  assert.equal(p.playing(), true);
  frames(10);
  near(p.time(), 1);
  p.setRate(2);
  frames(10);
  near(p.time(), 3, 0.001);
  assert.equal(p.ended(), true);
  assert.equal(p.playing(), false);
  assert.deepEqual(seen, ["ended"]);
  await p.play();
  near(p.time(), 0.2, 0.25);
  p.pause();
  p.seek(99);
  assert.equal(p.time(), 3, "clamped");
  p.skip(-1);
  assert.equal(p.time(), 2);
  p.dispose();
});

test("A-B loop: given points and the three-step cycle", async () => {
  const p = mediaPlayer({ src: "a.mp3", duration: 20 }, { manager: false });
  p.setLoop(2, 4);
  p.seek(3.5);
  await p.play();
  frames(6);
  assert.ok(p.time() >= 2 && p.time() < 4, `looped back: ${p.time()}`);
  p.pause();
  p.setLoop(null);
  assert.equal(p.loop(), null);
  p.seek(5); p.setLoop();
  assert.deepEqual(p.loop(), { a: 5, b: null });
  p.seek(8); p.setLoop();
  assert.deepEqual(p.loop(), { a: 5, b: 8 });
  p.setLoop();
  assert.equal(p.loop(), null);
  p.dispose();
});

test("volume: ≤ 1 without boost; boost exposes gain and keeps the element at ≤ 1; layers multiply", () => {
  const plain = mediaPlayer(null, { manager: false });
  plain.setVolume(1.7);
  assert.equal(plain.volume(), 1);
  const el = fakeMedia();
  const p = mediaPlayer(el, { boost: true, manager: false });
  assert.equal(p.maxVolume, 2);
  p.setVolume(1.5);
  assert.equal(p.volume(), 1.5);
  assert.equal(p.gain(), 1.5);
  assert.equal(el.volume, 1);
  p.attenuate("duck", 0.5);
  p.attenuate("sleep", 0.5);
  assert.equal(p.level(), 0.25);
  assert.equal(el.volume, 0.25);
  assert.equal(p.volume(), 1.5, "user volume untouched");
  p.attenuate("duck", 1);
  p.attenuate("sleep", 1, 400);
  frames(2);
  assert.ok(el.volume > 0.5 && el.volume < 1, `ramping: ${el.volume}`);
  frames(3);
  assert.equal(el.volume, 1);
  p.setMuted(true);
  assert.equal(el.muted, true);
  assert.equal(p.level(), 0);
  p.dispose(); plain.dispose();
});

test("element player: events drive the state, time follows the element every frame, native changes are adopted", async () => {
  const el = fakeMedia("video", 50);
  const p = mediaPlayer("clip.mp4", { manager: false });
  p.attach(el);
  assert.equal(el.getAttribute("src"), "clip.mp4");
  assert.equal(p.virtual(), false);
  el.duration = 61; el.fire("loadedmetadata");
  assert.equal(p.duration(), 61);
  await p.play();
  assert.equal(p.playing(), true);
  el.currentTime = 12.34;
  step(16);
  assert.equal(p.time(), 12.34, "read on the frame, no timeupdate needed");
  el.fire("waiting");
  assert.equal(p.waiting(), true);
  el.fire("playing");
  assert.equal(p.waiting(), false);
  el.volume = 0.3; el.fire("volumechange");
  assert.equal(p.volume(), 0.3, "native volume change adopted");
  p.setRate(1.5);
  assert.equal(el.playbackRate, 1.5);
  assert.equal(el.preservesPitch, true);
  el.error = { code: 4 }; el.fire("error");
  assert.ok(["This media format is not supported", "Bu ortam biçimi desteklenmiyor"].includes(p.error()));
  p.pause();
  assert.equal(p.playing(), false);
  el.currentTime = 61; el.fire("ended");
  assert.equal(p.ended(), true);
  el.duration = Infinity; el.fire("durationchange");
  assert.equal(p.live(), true);
  assert.equal(p.duration(), 0);
  p.dispose();
});

test("load keeps volume and rate, emits item, plays on when it was playing; chapters follow the item", async () => {
  const p = mediaPlayer({ src: "a.mp3", duration: 10 }, { manager: false, volume: 0.4, rate: 1.25 });
  const types = [];
  p.on("item", () => types.push("item"));
  await p.play();
  p.load({ src: "b.mp3", duration: 30, chapters: [{ start: 0, title: "Intro" }] });
  assert.deepEqual(types, ["item"]);
  assert.equal(p.item().src, "b.mp3");
  assert.equal(p.item().id, "b.mp3");
  assert.equal(p.volume(), 0.4);
  assert.equal(p.rate(), 1.25);
  assert.equal(p.playing(), true);
  assert.equal(p.chapters()[0].title, "Intro");
  assert.ok(isMediaPlayer(p));
  assert.ok(!isMediaPlayer(fakeMedia()));
  assert.ok(!isMediaPlayer(null));
  p.dispose();
});

const items = (n) => Array.from({ length: n }, (_, i) => ({ src: `${i}.mp3`, title: `T${i}`, duration: 2 }));
const seeded = (s = 7) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

test("queue: next / prev, repeat all wraps, shuffle keeps the current first", () => {
  const list = items(5);
  const q = queue(list, { start: 2, random: seeded() });
  assert.equal(q.index(), 2);
  assert.deepEqual(q.upNext().map((x) => x.title), ["T3", "T4"]);
  assert.equal(q.next(), true);
  assert.equal(q.next(), true);
  assert.equal(q.next(), false, "end");
  q.setRepeat("all");
  assert.equal(q.next(), true);
  assert.equal(q.index(), 0);
  assert.equal(q.prev(), true);
  assert.equal(q.index(), 4);
  q.setShuffle(true);
  assert.equal(q.order()[0], 4, "current first");
  assert.deepEqual([...q.order()].sort(), [0, 1, 2, 3, 4]);
  assert.equal(q.current(), list[4]);
  q.setShuffle(false);
  assert.deepEqual(q.order(), [0, 1, 2, 3, 4]);
});

test("queue: add next / end / at, move, remove the current, same object twice is a copy", () => {
  const list = items(3);
  const q = queue(list);
  q.add({ src: "x.mp3", title: "X" }, "next");
  assert.deepEqual(q.items().map((x) => x.title), ["T0", "X", "T1", "T2"]);
  q.add({ src: "y.mp3", title: "Y" });
  assert.equal(q.items().at(-1).title, "Y");
  q.add(list[0], 0);
  assert.equal(q.items().length, 6);
  assert.notEqual(q.items()[0], list[0], "a copy");
  q.goto(1);
  q.move(1, 3);
  assert.equal(q.items()[3], list[0]);
  assert.equal(q.index(), 3, "current follows the move");
  q.remove(3);
  assert.equal(q.current().title, "T2", "the next one becomes current");
  q.setShuffle(true);
  q.add({ src: "z.mp3", title: "Z" }, "next");
  assert.equal(q.upNext()[0].title, "Z", "next in shuffle too");
});

test("connectQueue: ended moves on and plays, repeat one restarts, prev restarts after 3 s", async () => {
  const q = queue(items(3));
  const p = mediaPlayer(null, { manager: false });
  const link = connectQueue(p, q);
  assert.equal(p.item().src, "0.mp3");
  await p.play();
  frames(21);
  assert.equal(p.item().src, "1.mp3");
  assert.equal(p.playing(), true);
  q.setRepeat("one");
  frames(21);
  assert.equal(p.item().src, "1.mp3");
  assert.equal(p.playing(), true);
  q.setRepeat("off");
  frames(5);
  assert.equal(link.prev(), true);
  assert.equal(p.item().src, "0.mp3", "under 3 s: previous item");
  p.pause();
  link.next(); link.next();
  frames(1);
  assert.equal(p.item().src, "2.mp3");
  await p.play();
  frames(21);
  assert.equal(p.ended(), true, "last item ends");
  link.dispose(); p.dispose();
});

test("formatTime / parseTime / parseMoment / momentUrl", () => {
  assert.equal(formatTime(83), "1:23");
  assert.equal(formatTime(3723), "1:02:03");
  assert.equal(formatTime(83, { hours: true }), "0:01:23");
  assert.equal(formatTime(161, { remaining: true }), "-2:41");
  assert.equal(formatTime(NaN), "0:00");
  assert.equal(parseTime("1:02:03"), 3723);
  assert.equal(parseTime("1m23s"), 83);
  assert.ok(Number.isNaN(parseTime("abc")));
  assert.equal(parseMoment("https://x.test/ep#t=1:23"), 83);
  assert.equal(parseMoment("/ep?t=83&x=1"), 83);
  assert.equal(parseMoment("/ep"), null);
  assert.equal(momentUrl("/ep/4", 83), "/ep/4#t=1:23");
  assert.equal(momentUrl("/ep/4#t=0:10", 83), "/ep/4#t=1:23");
});

test("repeatEach: each cue plays n times, then the next", async () => {
  const p = mediaPlayer(null, { duration: 10, manager: false });
  const cues = [{ start: 0, end: 1, text: "a" }, { start: 1, end: 2, text: "b" }];
  const r = repeatEach(p, cues, 3);
  await p.play();
  const passes = [];
  for (let i = 0; i < 80 && passes.length < 4; i++) {
    step(50);
    await flush();
    const key = `${r.cue()}:${r.count()}`;
    if (passes.at(-1) !== key) passes.push(key);
  }
  assert.deepEqual(passes, ["0:1", "0:2", "0:3", "1:1"]);
  r.dispose(); p.dispose();
});
