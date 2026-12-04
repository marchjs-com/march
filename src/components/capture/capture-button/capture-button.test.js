import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { mProps } = await import("../../../props/index.ts");
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { CaptureButton } = await import("./index.ts");
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, type, k, extra = {}) => el.dispatchEvent(Object.assign(new globalThis.Event(type, { bubbles: true, cancelable: true }), { key: k, repeat: false, ...extra }));
const pointer = (el, type) => el.dispatchEvent(Object.assign(new globalThis.Event(type, { bubbles: true, cancelable: true }), { pointerId: 1, pointerType: "touch", button: 0, clientX: 10, clientY: 10, timeStamp: Date.now() }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("CaptureButton: photo mode, a click captures; name, size, class, disabled", () => {
  let shots = 0;
  const disabled = signal(false);
  const [el, dispose] = mount(() => h(CaptureButton, { onCapture: () => shots++, size: "lg", class: "mine", disabled }));
  const b = el.querySelector("button.m-capture-btn");
  for (const c of ["m-capture-lg", "m-capture-photo", "mine"]) assert.ok(b.classList.contains(c), c);
  assert.equal(b.getAttribute("aria-label"), "Take photo");
  assert.equal(b.getAttribute("aria-pressed"), null);
  b.click();
  assert.equal(shots, 1);
  key(b, "keydown", "Enter");
  assert.equal(shots, 2, "Enter captures");
  key(b, "keydown", " "); key(b, "keyup", " ");
  assert.equal(shots, 3, "Space captures on release");
  disabled.set(true);
  assert.equal(b.disabled, true);
  b.click();
  assert.equal(shots, 3);
  dispose();
});

test("CaptureButton: video mode toggles recording (aria-pressed, morph class), own label, colour, progress ring", () => {
  const log = [];
  const progress = signal(null);
  const [el, dispose] = mount(() => mProps(h(CaptureButton, { mode: "video", label: "Film", progress, color: "brand-blue", onRecordStart: () => log.push("start"), onRecordEnd: () => log.push("end") }), {}));
  const b = el.querySelector("button");
  assert.equal(b.getAttribute("aria-label"), "Film");
  assert.equal(b.getAttribute("aria-pressed"), "false");
  assert.equal(b.getAttribute("data-m-color"), "brand-blue");
  b.click();
  assert.equal(b.getAttribute("aria-pressed"), "true");
  assert.ok(b.classList.contains("is-rec"));
  b.click();
  assert.deepEqual(log, ["start", "end"]);
  assert.ok(!b.classList.contains("is-rec"));
  const arc = b.querySelector(".m-capture-arc");
  assert.equal(arc.getAttribute("data-on"), null);
  progress.set(0.25);
  assert.equal(arc.getAttribute("stroke-dasharray"), "0.2500 1");
  assert.equal(arc.getAttribute("data-on"), "");
  progress.set(2);
  assert.equal(arc.getAttribute("stroke-dasharray"), "1.0000 1", "clamped");
  dispose();
});

test("CaptureButton: controlled recording follows the prop", () => {
  const recording = signal(true);
  const [el, dispose] = mount(() => h(CaptureButton, { mode: "video", recording }));
  const b = el.querySelector("button");
  assert.ok(b.classList.contains("is-rec"));
  recording.set(false);
  assert.ok(!b.classList.contains("is-rec"));
  dispose();
});

test("CaptureButton: hold mode, tap = photo, holding Space records until release", async () => {
  const log = [];
  const [el, dispose] = mount(() => h(CaptureButton, { mode: "hold", holdMs: 20, onCapture: () => log.push("shot"), onRecordStart: () => log.push("start"), onRecordEnd: () => log.push("end"), motion: false }));
  const b = el.querySelector("button");
  assert.ok(b.classList.contains("is-still"));
  key(b, "keydown", " "); key(b, "keyup", " ");
  assert.deepEqual(log, ["shot"]);
  key(b, "keydown", " ");
  await wait(60);
  assert.deepEqual(log, ["shot", "start"]);
  assert.equal(b.getAttribute("aria-pressed"), "true");
  key(b, "keyup", " ");
  assert.deepEqual(log, ["shot", "start", "end"]);
  dispose();
});

test("CaptureButton: pointer hold records, the click after the release is not a photo", async () => {
  const log = [];
  const [el, dispose] = mount(() => h(CaptureButton, { mode: "hold", holdMs: 20, onCapture: () => log.push("shot"), onRecordStart: () => log.push("start"), onRecordEnd: () => log.push("end") }));
  const b = el.querySelector("button");
  pointer(b, "pointerdown");
  await wait(60);
  pointer(b, "pointerup");
  b.click();
  assert.deepEqual(log, ["start", "end"]);
  dispose();
});

test("CaptureButton: burst mode fires while held", async () => {
  let shots = 0;
  const [el, dispose] = mount(() => h(CaptureButton, { mode: "burst", holdMs: 10, burstInterval: 30, onCapture: () => shots++ }));
  const b = el.querySelector("button");
  key(b, "keydown", " ");
  for (let i = 0; i < 50 && shots < 2; i++) await wait(30);
  key(b, "keyup", " ");
  const n = shots;
  assert.ok(n >= 2, `burst shots: ${n}`);
  await wait(80);
  assert.equal(shots, n, "stops on release");
  dispose();
});
