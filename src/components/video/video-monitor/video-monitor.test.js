import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const clock = await import("../../../motion/engine/clock.ts");
clock.manualClock(true);
const { setReducedMotion } = await import("../../../motion/env.ts");
setReducedMotion(false);
const { VideoMonitor, rateText } = await import("./index.ts");

const key = (el, k, o = {}) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o }));
const keyUp = (el, k) => el.dispatchEvent(new globalThis.KeyboardEvent("keyup", { key: k, bubbles: true }));
const mount = (props) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(VideoMonitor, props), el);
  return { el, root: el.querySelector(".m-vm"), dispose };
};
const labels = (el) => el.querySelectorAll(".m-vm-transport button").map((b) => b.getAttribute("aria-label")).filter(Boolean);

test("VideoMonitor: program picture drawn by the renderer, timecode, mark bar playhead, transport", () => {
  const calls = [];
  const { el, root, dispose } = mount({ mode: "program", duration: 10, fps: 25, render: (t, canvas) => { calls.push([t, canvas.tagName]); } });
  assert.ok(root.classList.contains("m-vm-program"));
  assert.ok(el.querySelector("canvas.m-vm-canvas"));
  assert.equal(el.querySelector("video"), null);
  assert.deepEqual(calls[0], [0, "CANVAS"]);
  assert.equal(el.querySelector(".m-vm-time").textContent, "00:00:00:00");
  assert.equal(el.querySelector(".m-vm-mode").textContent, "Program");
  const head = el.querySelector(".m-vm-head");
  assert.equal(head.getAttribute("role"), "slider");
  assert.equal(head.getAttribute("aria-valuetext"), "00:00:00:00");
  head.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
  assert.equal(head.getAttribute("aria-valuetext"), "00:00:00:01", "the playhead slider steps one frame (and the monitor does not step again)");
  assert.deepEqual(labels(el), ["Mark in", "Mark out", "Go to in", "Previous frame", "Play", "Next frame", "Go to out", "Loop", "Lift", "Extract"]);
  assert.ok(el.querySelector(".m-vm-shuttle input[type=range]"));
  assert.equal(rateText(2), "2×");
  assert.equal(rateText(-4), "−4×");
  assert.equal(rateText(0.25), "¼×");
  assert.equal(rateText(-0.5), "−½×");
  dispose();
});

test("VideoMonitor: J-K-L rates and frame steps on the motion clock", () => {
  const draws = [], rates = [], plays = [];
  const time = signal(0);
  const { el, root, dispose } = mount({ mode: "program", duration: 10, fps: 25, "bind:time": time, render: (t) => { draws.push(t); }, onRateChange: (r) => rates.push(r), onPlayChange: (p) => plays.push(p) });
  key(root, "l");
  assert.deepEqual(rates, [1]);
  assert.deepEqual(plays, [true]);
  assert.equal(el.querySelector(".m-vm-play").getAttribute("aria-label"), "Pause");
  clock.step(40);
  assert.equal(time(), 0.04, "one frame at 1×");
  assert.equal(draws.at(-1), 0.04);
  keyUp(root, "l");
  key(root, "l");
  clock.step(40);
  assert.equal(time(), 0.12, "two frames at 2×");
  assert.equal(el.querySelector(".m-vm-rate").hidden, false, "the rate badge shows while shuttling");
  assert.equal(el.querySelector(".m-vm-rate").textContent, "2×");
  keyUp(root, "l");
  key(root, "k");
  assert.equal(rates.at(-1), 0);
  key(root, "l");
  assert.equal(rates.at(-1), 0.25, "K held + L: quarter speed");
  for (let i = 0; i < 4; i++) clock.step(40);
  assert.equal(time(), 0.16, "a quarter frame per frame");
  keyUp(root, "l");
  assert.equal(rates.at(-1), 0);
  keyUp(root, "k");
  key(root, "j");
  assert.equal(rates.at(-1), -1);
  clock.step(40);
  assert.equal(time(), 0.12, "J plays backwards");
  keyUp(root, "j");
  key(root, "ArrowRight");
  assert.equal(rates.at(-1), 0, "a step pauses");
  assert.equal(time(), 0.16);
  key(root, "ArrowRight", { shiftKey: true });
  assert.equal(time(), 0.56, "Shift: ten frames");
  key(root, "ArrowLeft");
  assert.equal(time(), 0.52);
  key(root, "End");
  assert.equal(time(), 10);
  key(root, " ");
  assert.equal(rates.at(-1), 1);
  assert.equal(time(), 0, "play at the end starts again");
  key(root, " ");
  assert.equal(plays.at(-1), false);
  time.set(2);
  assert.equal(el.querySelector(".m-vm-time").textContent, "00:00:02:00", "bind:time moves the playhead");
  dispose();
});

test("VideoMonitor: marks by keyboard, edits, go-to field, events", async () => {
  const marks = [], inserts = [], overwrites = [], lifts = [];
  const mIn = signal(null), mOut = signal(null);
  let api;
  const { el, root, dispose } = mount({
    src: "/clip.mp4", duration: 10, fps: 25, "bind:markIn": mIn, "bind:markOut": mOut, markers: [{ at: 5, color: "red", label: "Beat" }],
    onMarksChange: (m) => marks.push(m), onInsert: (e) => inserts.push(e), onOverwrite: (e) => overwrites.push(e), onLift: (e) => lifts.push(e), onReady: (a) => { api = a; },
  });
  await Promise.resolve();
  assert.ok(api, "onReady hands the api over");
  assert.ok(el.querySelector("video.m-vm-video"));
  assert.equal(el.querySelector(".m-vm-mode").textContent, "Source");
  assert.equal(el.querySelector(".m-vm-video").muted, true);
  key(root, "ArrowRight", { shiftKey: true });
  key(root, "i");
  assert.equal(mIn(), 0.4);
  key(root, "ArrowRight", { shiftKey: true });
  key(root, "ArrowRight", { shiftKey: true });
  key(root, "o");
  assert.equal(mOut(), 1.2);
  assert.deepEqual(marks.at(-1), { in: 0.4, out: 1.2 });
  assert.equal(el.querySelector(".m-vm-range").hasAttribute("hidden"), false);
  assert.match(el.querySelector(".m-vm-dur").textContent, /00:00:00:20$/);
  assert.equal(el.querySelectorAll(".m-vm-marker").length, 1);
  key(root, "I", { shiftKey: true });
  assert.equal(el.querySelector(".m-vm-time").textContent, "00:00:00:10", "Shift+I goes to the in mark");
  key(root, ",");
  key(root, ".");
  key(root, ";");
  assert.deepEqual(inserts, [{ in: 0.4, out: 1.2, time: 0.4 }]);
  assert.equal(overwrites.length, 1);
  assert.equal(lifts.length, 0, "lift belongs to the program monitor");
  el.querySelector(".m-vm-insert").dispatchEvent(new globalThis.MouseEvent("click", { bubbles: true }));
  assert.equal(inserts.length, 2);
  key(root, "i", { altKey: true, code: "KeyI" });
  assert.deepEqual(marks.at(-1), { in: null, out: 1.2 });
  key(root, "x", { altKey: true, code: "KeyX" });
  assert.equal(mOut(), null);
  assert.equal(el.querySelector(".m-vm-range").hasAttribute("hidden"), true);
  key(root, "=");
  const input = el.querySelector(".m-vm-goto");
  assert.ok(input, "= opens the go-to field");
  input.value = "00:00:02:05";
  input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  key(input, "Enter");
  assert.equal(el.querySelector(".m-vm-goto"), null);
  assert.equal(el.querySelector(".m-vm-time").textContent, "00:00:02:05");
  assert.equal(el.querySelector(".m-vm-video").currentTime, 2.2, "the video shows the frame");
  api.markIn(1); api.markOut(3);
  assert.deepEqual([mIn(), mOut()], [1, 3]);
  api.clearMarks();
  assert.deepEqual([mIn(), mOut()], [null, null]);
  assert.equal(api.video(), el.querySelector("video"));
  assert.equal(api.canvas(), null);
  dispose();
});

test("VideoMonitor: parts off, own texts and chip, guides, readonly", () => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const own = document.createElement("b");
  own.className = "own-chip";
  const extra = document.createElement("i");
  extra.className = "extra";
  const insert = [];
  const dispose = render(() => [
    h(VideoMonitor, { mode: "program", class: "mine", timecode: false, markBar: false, shuttle: false, rateBadge: false, modeChip: false, transport: ["play"], toolbarEnd: extra,
      labels: { monitor: "Viewer", play: "Start" } }),
    h(VideoMonitor, { src: "/a.mp4", modeChip: own, transport: false, guides: ["safe", "thirds", "center"], labels: { source: "Clip" } }),
    h(VideoMonitor, { src: "/a.mp4", readonly: true, labels: { source: "Clip", insert: "Put in" }, onInsert: (e) => insert.push(e) }),
  ], el);
  const [a, b, c] = el.querySelectorAll(".m-vm");
  assert.ok(a.classList.contains("mine"));
  assert.equal(a.getAttribute("aria-label"), "Viewer");
  assert.equal(a.querySelector(".m-vm-tc"), null);
  assert.equal(a.querySelector(".m-vm-bar"), null);
  assert.equal(a.querySelector(".m-vm-shuttle"), null);
  assert.equal(a.querySelector(".m-vm-mode"), null);
  assert.deepEqual(labels(a), ["Start"]);
  assert.ok(a.querySelector(".m-vm-transport .extra"), "toolbarEnd");
  key(a, "l");
  clock.step(16);
  assert.equal(a.querySelector(".m-vm-rate").hidden, true, "no rate badge");
  key(a, "k");
  assert.equal(b.querySelector(".m-vm-transport"), null);
  assert.ok(b.querySelector(".own-chip"));
  assert.equal(b.getAttribute("aria-label"), "Clip");
  assert.equal(b.querySelectorAll(".m-vm-guides rect").length, 2, "action and title safe");
  assert.ok(b.querySelector(".m-vm-thirds"));
  assert.ok(b.querySelector(".m-vm-center"));
  assert.ok(c.querySelector(".m-vm-insert").disabled, "readonly: no edits");
  assert.equal(c.querySelector(".m-vm-insert").getAttribute("aria-label"), "Put in");
  key(c, "i");
  key(c, ",");
  assert.equal(c.querySelector(".m-vm-range").hasAttribute("hidden"), true);
  assert.equal(insert.length, 0);
  dispose();
});

test("VideoMonitor: motion named effects replaced, and off", async () => {
  const proto = Object.getPrototypeOf(document.createElement("div"));
  let native = 0;
  proto.animate = function () { native++; return { finished: Promise.resolve(), playState: "finished", playbackRate: 1, cancel() {}, finish() {}, pause() {}, play() {}, addEventListener() {} }; };
  try {
    const seen = [];
    const fn = (el, o) => { seen.push(o.kind); };
    const a = mount({ src: "/a.mp4", duration: 10, motion: { mark: fn, flash: fn, badge: false } });
    key(a.root, "i");
    key(a.root, ",");
    key(a.root, "l"); keyUp(a.root, "l"); key(a.root, "l");
    assert.deepEqual(seen, ["mark", "flash"], "own animations; badge off");
    assert.equal(native, 0);
    key(a.root, "k");
    a.dispose();
    const b = mount({ src: "/a.mp4", duration: 10, guides: "thirds" });
    await Promise.resolve();
    key(b.root, "o");
    assert.ok(native >= 2, "built-in guides fade and mark pulse play");
    b.dispose();
    native = 0;
    const c = mount({ src: "/a.mp4", duration: 10, guides: "thirds", motion: false });
    await Promise.resolve();
    key(c.root, "o");
    key(c.root, ",");
    key(c.root, "l"); keyUp(c.root, "l"); key(c.root, "l");
    assert.equal(native, 0, "motion={false}: nothing animates");
    assert.equal(c.el.querySelector(".m-vm-rate").hidden, false, "the badge still shows, without motion");
    c.dispose();
  } finally { delete proto.animate; }
});
