import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document, window } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
// the test DOM has no WebGL and no media: a WebGL stand-in that accepts every call, play / pause stubs
const draws = [];
const fakeGL = (canvas) => new Proxy({ canvas }, { get: (o, k) => (k in o ? o[k] : typeof k !== "string" ? undefined : /^[A-Z_0-9]+$/.test(k) ? 1
  : k === "getAttribLocation" ? () => 0 : k === "drawArrays" ? () => draws.push(1) : () => ({})) });
const withGL = (on) => { globalThis.HTMLElement.prototype.getContext = on ? function () { return fakeGL(this); } : undefined; };
const calls = [];
globalThis.HTMLElement.prototype.play = function () { calls.push("play"); return Promise.resolve(); };
globalThis.HTMLElement.prototype.pause = function () { calls.push("pause"); };
const { h, render, signal } = await import("../../../index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { Video360 } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, extra = {}) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }, extra));

test("Video360: without WebGL the poster and a note, no controls", () => {
  withGL(false);
  const m = mount(() => h(Video360, { src: "pano.mp4", poster: "pano.jpg", labels: { noWebgl: "No 3D here" } }));
  const root = m.el.querySelector(".m-v360");
  assert.ok(root.classList.contains("is-fallback"));
  assert.equal(m.el.querySelector(".m-v360-note").textContent, "No 3D here");
  assert.ok(m.el.querySelector(".m-v360-fallback img, .m-v360-fallback .m-v360-poster"), "the poster");
  assert.equal(m.el.querySelector(".m-v360-bar"), null);
  m.dispose();
});

test("Video360: keys look and zoom (bind), limits, wheel, Home resets, onViewChange", () => {
  withGL(true);
  const yaw = signal(0), pitch = signal(0), fov = signal(75), views = [];
  const m = mount(() => h(Video360, { image: "pano.jpg", yaw, pitch, fov, motion: false, onViewChange: (v) => views.push(v) }));
  const view = m.el.querySelector("[role=application]");
  assert.equal(view.getAttribute("aria-roledescription"), "360° viewer");
  assert.equal(view.getAttribute("aria-label"), "360° picture");
  assert.equal(view.getAttribute("tabindex"), "0");
  key(view, "ArrowRight"); assert.equal(yaw(), 5);
  key(view, "ArrowLeft", { shiftKey: true }); assert.equal(yaw(), -10);
  key(view, "ArrowUp"); assert.equal(pitch(), 5);
  key(view, "+"); assert.equal(fov(), 70);
  key(view, "-"); key(view, "-"); assert.equal(fov(), 80);
  for (let i = 0; i < 30; i++) key(view, "ArrowUp");
  assert.equal(pitch(), 85, "pitch stops at 85°");
  yaw.set(178); key(view, "ArrowRight"); assert.equal(yaw(), -177, "yaw wraps");
  view.dispatchEvent(Object.assign(new globalThis.Event("wheel", { bubbles: true, cancelable: true }), { deltaY: 1000 }));
  assert.equal(fov(), 100, "zoom stops at 100°");
  key(view, "Home");
  assert.deepEqual([yaw(), pitch(), fov()], [0, 0, 75]);
  assert.deepEqual(views.at(-1), { yaw: 0, pitch: 0, fov: 75 });
  m.dispose();
});

test("Video360: video controls (play, mute, reset, compass), own labels, parts off, image has no play", () => {
  withGL(true); calls.length = 0;
  const yaw = signal(30);
  const m = mount(() => h(Video360, { src: "pano.mp4", yaw, motion: false, labels: { play: "Go", mute: "Quiet", unmute: "Sound", compass: (d) => `Heading ${d}` } }));
  const play = m.el.querySelector(".m-v360-play");
  assert.equal(play.getAttribute("aria-label"), "Go");
  play.click();
  assert.deepEqual(calls, ["play"]);
  const mute = m.el.querySelector(".m-v360-mute");
  assert.equal(mute.getAttribute("aria-label"), "Sound");
  assert.equal(m.el.querySelector("video").muted, true);
  mute.click();
  assert.equal(mute.getAttribute("aria-label"), "Quiet");
  assert.equal(m.el.querySelector("video").muted, false);
  const compass = m.el.querySelector(".m-v360-compass");
  assert.equal(compass.getAttribute("aria-label"), "Heading 30");
  assert.match(m.el.querySelector(".m-v360-needle").style.getPropertyValue("transform"), /rotate\(-30deg\)/);
  compass.click();
  assert.equal(yaw(), 0, "the compass faces forward");
  assert.ok(m.el.querySelector(".m-v360-reset"));
  assert.equal(m.el.querySelector(".m-v360-gyro"), null, "no gyro unless asked for");
  m.dispose();
  const m2 = mount(() => h(Video360, { image: "pano.jpg", compass: false, class: "mine" }));
  assert.ok(m2.el.querySelector(".m-v360").classList.contains("mine"));
  assert.equal(m2.el.querySelector(".m-v360-play"), null, "a still has no play button");
  assert.equal(m2.el.querySelector(".m-v360-compass"), null);
  m2.dispose();
  const m3 = mount(() => h(Video360, { image: "pano.jpg", controls: false }));
  assert.equal(m3.el.querySelector(".m-v360-bar"), null);
  m3.dispose();
});

test("Video360: auto-rotation on the shared clock stops at the first touch; gyro only after a tap", async () => {
  withGL(true);
  const yaw = signal(0);
  manualClock(true);
  const m = mount(() => h(Video360, { image: "pano.jpg", yaw, autoRotate: 10, gyro: true }));
  step(500);
  assert.ok(Math.abs(yaw() - 5) < 0.01, `turns 10°/s (got ${yaw()})`);
  const view = m.el.querySelector("[role=application]");
  key(view, "ArrowDown");
  const y = yaw();
  step(500);
  assert.equal(yaw(), y, "stopped by the first touch");
  manualClock(false);
  m.dispose();
  // the device's motion: no listener until the button is pressed
  let asked = 0;
  globalThis.DeviceOrientationEvent = class {};
  globalThis.DeviceOrientationEvent.requestPermission = async () => { asked++; return "granted"; };
  const y2 = signal(0), p2 = signal(0);
  const m2 = mount(() => h(Video360, { image: "pano.jpg", yaw: y2, pitch: p2, gyro: true, labels: { gyro: "Tilt to look" } }));
  const orient = (alpha, beta) => globalThis.dispatchEvent(Object.assign(new globalThis.Event("deviceorientation"), { alpha, beta }));
  orient(40, 100);
  assert.equal(y2(), 0, "nothing before the tap");
  assert.equal(asked, 0);
  const g = m2.el.querySelector(".m-v360-gyro");
  assert.equal(g.getAttribute("aria-label"), "Tilt to look");
  g.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(asked, 1);
  orient(40, 100);
  orient(30, 110);
  assert.equal(y2(), 10);
  assert.equal(p2(), 20);
  m2.dispose();
  delete globalThis.DeviceOrientationEvent;
  void window;
});
