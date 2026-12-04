import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { setReducedMotion } = await import("../../../motion/env.ts");
setReducedMotion(false);
const { TrimMonitor, signedFrames } = await import("./index.ts");

const key = (el, k, o = {}) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o }));
const click = (el) => el.dispatchEvent(new globalThis.MouseEvent("click", { bubbles: true }));
const mount = (props) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(TrimMonitor, props), el);
  return { el, root: el.querySelector(".m-tm"), dispose };
};

test("TrimMonitor: both sides drawn, timecode, offset, trim buttons per side and for roll", () => {
  const draws = [];
  const { el, root, dispose } = mount({ aTime: 4, bTime: 10.04, fps: 25, renderSide: (side, t, canvas) => draws.push([side, t, canvas.tagName]) });
  assert.deepEqual(draws.slice(0, 2), [["a", 4, "CANVAS"], ["b", 10.04, "CANVAS"]]);
  assert.equal(el.querySelectorAll(".m-tm-pic canvas").length, 2);
  assert.deepEqual(el.querySelectorAll(".m-tm-tc").map((x) => x.textContent), ["00:00:04:00", "00:00:10:01"]);
  assert.deepEqual(el.querySelectorAll(".m-tm-off").map((x) => x.textContent), ["Offset0", "Offset0"]);
  assert.ok(root.classList.contains("is-roll"), "roll by default");
  assert.equal(el.querySelector(".m-tm-mode").textContent, "Roll");
  assert.deepEqual(el.querySelectorAll(".m-tm-steps-a button").map((b) => b.getAttribute("aria-label")),
    ["Trim Outgoing (A) by −5 frames", "Trim Outgoing (A) by −1 frames", "Trim Outgoing (A) by +1 frames", "Trim Outgoing (A) by +5 frames"]);
  assert.deepEqual(el.querySelectorAll(".m-tm-steps-roll .m-tm-step-n").map((b) => b.textContent), ["−5", "−1", "+1", "+5"]);
  assert.equal(el.querySelector(".m-tm-pic-a").getAttribute("aria-pressed"), "false");
  assert.equal(signedFrames(3), "+3");
  assert.equal(signedFrames(-2), "−2");
  dispose();
});

test("TrimMonitor: side by keys and clicks, Ctrl/⌘ arrows trim, own offset count, events", () => {
  const side = signal("roll");
  const trims = [], sides = [];
  const { el, root, dispose } = mount({ "bind:side": side, onTrim: (x) => trims.push(x), onSideChange: (s) => sides.push(s) });
  key(root, "[");
  assert.equal(side(), "a");
  assert.equal(el.querySelector(".m-tm-pic-a").getAttribute("aria-pressed"), "true");
  assert.equal(el.querySelector(".m-tm-mode").textContent, "Ripple A");
  key(root, "ArrowRight", { ctrlKey: true });
  key(root, "ArrowLeft", { ctrlKey: true, shiftKey: true });
  assert.deepEqual(trims, [{ side: "a", frames: 1 }, { side: "a", frames: -5 }]);
  assert.equal(el.querySelector(".m-tm-info-a .m-tm-off").textContent, "Offset−4", "counted while no offset is given");
  key(root, "]");
  key(root, "ArrowRight", { metaKey: true });
  assert.deepEqual(trims.at(-1), { side: "b", frames: 1 });
  key(root, "\\");
  assert.equal(side(), "roll");
  click(el.querySelector(".m-tm-pic-b"));
  assert.equal(side(), "b");
  click(el.querySelector(".m-tm-steps-roll .m-tm-step"));
  assert.deepEqual(trims.at(-1), { side: "roll", frames: -5 });
  assert.equal(side(), "roll", "a roll button rolls");
  click(el.querySelector(".m-tm-mode button"));
  assert.equal(side(), "b", "the chip goes back to the last ripple side");
  assert.deepEqual(sides, ["a", "b", "roll", "b", "roll", "b"]);
  key(root, "ArrowRight");
  assert.equal(trims.length, 4, "an arrow without Ctrl / ⌘ does not trim");
  dispose();
});

test("TrimMonitor: controlled offset, parts off, own texts, readonly", () => {
  const off = signal(3);
  const trims = [];
  const el = document.createElement("div");
  document.body.appendChild(el);
  const own = document.createElement("b");
  own.className = "own-chip";
  const dispose = render(() => [
    h(TrimMonitor, { get offset() { return off(); }, side: "b", class: "mine", buttons: ["roll"], timecode: false, captions: false, modeChip: false,
      labels: { trim: "Edge", a: "Out", b: "In", offset: "Δ", step: (n, s) => `${s} ${n}` } }),
    h(TrimMonitor, { buttons: false, offsets: false, modeChip: own, readonly: true, onTrim: (x) => trims.push(x) }),
  ], el);
  const [a, b] = el.querySelectorAll(".m-tm");
  assert.ok(a.classList.contains("mine"));
  assert.equal(a.getAttribute("aria-label"), "Edge");
  assert.equal(a.querySelector(".m-tm-tc"), null);
  assert.equal(a.querySelector(".m-tm-caption"), null);
  assert.equal(a.querySelector(".m-tm-mode"), null);
  assert.equal(a.querySelector(".m-tm-steps-a"), null);
  assert.deepEqual(a.querySelectorAll(".m-tm-steps-roll button").map((x) => x.getAttribute("aria-label")), ["roll -5", "roll -1", "roll 1", "roll 5"]);
  assert.equal(a.querySelector(".m-tm-pic-a").getAttribute("aria-label"), "Out");
  assert.equal(a.querySelector(".m-tm-info-b .m-tm-off").textContent, "Δ+3");
  off.set(-2);
  assert.equal(a.querySelector(".m-tm-info-b .m-tm-off").textContent, "Δ−2", "the offset follows its prop");
  assert.equal(b.querySelector(".m-tm-steps"), null);
  assert.equal(b.querySelector(".m-tm-roll"), null);
  assert.equal(b.querySelector(".m-tm-off"), null);
  assert.ok(b.querySelector(".own-chip"));
  key(b, "[");
  assert.ok(b.classList.contains("is-a"), "readonly: the side can still be picked");
  key(b, "ArrowRight", { ctrlKey: true });
  assert.equal(trims.length, 0, "readonly: no trims");
  dispose();
});

test("TrimMonitor: nudge and side motion replaced, and off", () => {
  const seen = [];
  const fn = (el, o) => seen.push([o.kind, o.side, o.frames]);
  const a = mount({ motion: { nudge: fn, side: fn } });
  key(a.root, "[");
  key(a.root, "ArrowRight", { ctrlKey: true });
  key(a.root, "\\");
  key(a.root, "ArrowLeft", { ctrlKey: true });
  assert.deepEqual(seen, [["side", "a", undefined], ["nudge", "a", 1], ["side", "roll", undefined], ["nudge", "roll", -1], ["nudge", "roll", -1]], "roll nudges both pictures");
  a.dispose();
  const proto = Object.getPrototypeOf(document.createElement("div"));
  let native = 0;
  proto.animate = function () { native++; return { finished: Promise.resolve(), playState: "finished", playbackRate: 1, cancel() {}, finish() {}, pause() {}, play() {}, addEventListener() {} }; };
  try {
    const b = mount({});
    key(b.root, "ArrowRight", { ctrlKey: true });
    assert.ok(native >= 2, "the built-in nudge plays");
    b.dispose();
    native = 0;
    const c = mount({ motion: false });
    key(c.root, "[");
    key(c.root, "ArrowRight", { ctrlKey: true });
    assert.equal(native, 0, "motion={false}: nothing animates");
    c.dispose();
  } finally { delete proto.animate; }
});
