import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { setReducedOverride } = await import("../../../motion/engine/prefs.ts");
locale.set("en");
const { GranularPad, densityAt, heightOf } = await import("./index.ts");

class Param { constructor(v = 1) { this.value = v; } setValueAtTime() {} linearRampToValueAtTime() {} cancelScheduledValues() {} setValueCurveAtTime() {} }
class Node { constructor() { this.out = []; } connect(n) { this.out.push(n); return n; } disconnect() {} }
function fakeCtx() {
  const ctx = {
    sampleRate: 4000, currentTime: 0, state: "running", sources: [], destination: new Node(),
    createBuffer: (ch, len, r) => { const d = new Float32Array(len); return { length: len, sampleRate: r, duration: len / r, getChannelData: () => d }; },
    createBufferSource: () => { const s = Object.assign(new Node(), { buffer: null, playbackRate: new Param(1), start(t) { s.started = t; }, stop(t) { s.stopped = t; } }); ctx.sources.push(s); return s; },
    createGain: () => Object.assign(new Node(), { gain: new Param(1) }),
    createStereoPanner: () => Object.assign(new Node(), { pan: new Param(0) }),
  };
  return ctx;
}
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); return { el, dispose: render(fn, el) }; };
const fire = (el, type, init = {}) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), init));
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
const box = (el) => { el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 }); };

test("densityAt / heightOf: an exponential 1–80 grains per second over the pad's height", () => {
  assert.equal(densityAt(0), 1); assert.equal(densityAt(1), 80);
  assert.ok(Math.abs(heightOf(densityAt(0.5)) - 0.5) < 0.02);
});

test("GranularPad: an XY pad slider over the waveform; keys move position (x) and density (y); bind:params", () => {
  const params = signal({ position: 0.3, density: 18 });
  const { el, dispose } = mount(() => h(GranularPad, { "bind:params": params, context: () => null }));
  const pad = el.querySelector(".m-granular-xy");
  assert.equal(pad.getAttribute("role"), "slider");
  assert.equal(pad.getAttribute("aria-roledescription"), "XY pad");
  assert.equal(pad.getAttribute("aria-valuenow"), "30");
  assert.equal(pad.getAttribute("aria-valuetext"), "Position 30 %, 18 grains per second");
  assert.ok(pad.querySelector(".m-waveform, .m-granular-wave"), "the waveform under the pad");
  key(pad, "ArrowRight"); assert.ok(Math.abs(params().position - 0.31) < 1e-9);
  key(pad, "ArrowRight", { shiftKey: true }); assert.ok(Math.abs(params().position - 0.41) < 1e-9);
  key(pad, "ArrowUp"); assert.equal(params().density, 19);
  key(pad, "ArrowDown", { shiftKey: true }); assert.equal(params().density, 9);
  key(pad, "End"); assert.equal(params().position, 1);
  key(pad, "Home"); assert.equal(params().position, 0);
  assert.equal(pad.style.getPropertyValue("--m-granular-x"), "0%");
  dispose();
});

test("GranularPad: dragging sets position × density; knobs and freeze write the parameters", () => {
  const params = signal({});
  const { el, dispose } = mount(() => h(GranularPad, { "bind:params": params, context: () => null }));
  const pad = el.querySelector(".m-granular-xy"); box(pad);
  fire(pad, "pointerdown", { clientX: 50, clientY: 0, pointerId: 1, pointerType: "mouse", button: 0 });
  fire(document, "pointerup", { clientX: 50, clientY: 0, pointerId: 1, pointerType: "mouse", button: 0 });
  assert.equal(params().position, 0.25);
  assert.equal(params().density, 80, "the top is the densest");
  const knobs = [...el.querySelectorAll(".m-granular-knobs [role=slider]")];
  assert.deepEqual([...el.querySelectorAll(".m-knob-label")].map((l) => l.textContent), ["Grain size", "Pitch", "Spread", "Scatter"]);
  key(knobs[1], "ArrowUp"); assert.equal(params().pitch, 1);
  key(knobs[0], "End"); assert.equal(params().grainSize, 0.5);
  fire(el.querySelector(".m-granular-freeze [role=switch]"), "click");
  assert.equal(params().freeze, true);
  assert.ok(el.querySelector(".m-granular").classList.contains("is-frozen"));
  dispose();
});

test("GranularPad: play starts the grain engine after the click (events); the particle view follows motion", () => {
  manualClock(true);
  const ctx = fakeCtx(), seen = [];
  const { el, dispose } = mount(() => h(GranularPad, { context: () => ctx, onPlay: () => seen.push("play"), onStop: () => seen.push("stop") }));
  assert.equal(ctx.sources.length, 0, "nothing before a click");
  const btn = el.querySelector(".m-granular-head button");
  assert.equal(btn.getAttribute("aria-label"), "Play");
  fire(btn, "click");
  assert.ok(ctx.sources.length > 0, "grains scheduled");
  assert.equal(btn.getAttribute("aria-label"), "Stop");
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  ctx.currentTime = 0.3; step(16);
  const n = ctx.sources.length;
  assert.ok(n > 1);
  fire(btn, "click");
  ctx.currentTime = 0.6; step(16);
  assert.equal(ctx.sources.length, n, "stopped");
  assert.deepEqual(seen, ["play", "stop"]);
  dispose();
  manualClock(false);
});

test("GranularPad: parts off and own labels; reduced motion: no particle drawing", () => {
  const { el, dispose } = mount(() => h(GranularPad, { context: () => null, particles: false, knobs: false, freeze: false,
    labels: { title: "Clouds", pad: "Where and how many", valueText: (p, d) => `${Math.round(p * 10)} / ${d}` } }));
  assert.equal(el.querySelector("canvas.m-granular-particles"), null);
  assert.equal(el.querySelector(".m-granular-knobs"), null);
  assert.equal(el.querySelector(".m-granular-freeze"), null);
  assert.equal(el.querySelector(".m-granular-title").textContent, "Clouds");
  const pad = el.querySelector(".m-granular-xy");
  assert.equal(pad.getAttribute("aria-label"), "Where and how many");
  assert.equal(pad.getAttribute("aria-valuetext"), "3 / 18");
  dispose();
  setReducedOverride(true);
  manualClock(true);
  const ctx = fakeCtx();
  const b = mount(() => h(GranularPad, { context: () => ctx }));
  const canvas = b.el.querySelector("canvas.m-granular-particles");
  let drawn = 0;
  canvas.getContext = () => ({ setTransform() {}, clearRect() {}, beginPath() {}, arc() { drawn++; }, fill() {}, set fillStyle(v) {}, set globalAlpha(v) {} });
  fire(b.el.querySelector(".m-granular-head button"), "click");
  ctx.currentTime = 0.05; step(16); step(16);
  assert.equal(drawn, 0, "still");
  setReducedOverride(null);
  b.dispose();
  manualClock(false);
});
