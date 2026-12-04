import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ZoomControl, pinchZoom, formatZoom } = await import("./index.ts");
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k, shiftKey: false }));
const ptr = (el, type, id, x, y) => el.dispatchEvent(Object.assign(new globalThis.Event(type, { bubbles: true, cancelable: true }), { pointerId: id, clientX: x, clientY: y, pointerType: "touch", button: 0 }));

test("ZoomControl: pills filtered by min / max, active pill shows the value, a tap changes it", () => {
  const value = signal(1);
  const [el, dispose] = mount(() => h(ZoomControl, { value, onChange: (v) => value.set(v), min: 1, max: 5, class: "mine", motion: false }));
  const root = el.querySelector(".m-zoom");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Zoom");
  assert.ok(root.classList.contains("mine"));
  const pills = [...root.querySelectorAll(".m-zoom-pill")];
  assert.deepEqual(pills.map((p) => p.getAttribute("aria-label")), ["1×", "2×", "3×"], "0.5 filtered out by min");
  assert.equal(pills[0].getAttribute("aria-pressed"), "true");
  pills[2].click();
  assert.equal(value(), 3);
  assert.equal(pills[2].getAttribute("aria-pressed"), "true");
  value.set(2.4);
  assert.equal(pills[1].getAttribute("aria-pressed"), "true");
  assert.match(pills[1].textContent, /^2[.,]4×$/);
  assert.equal(pills[0].textContent, "1");
  dispose();
});

test("ZoomControl: the dial is a keyboard slider; own levels, label, format; dial off", () => {
  const value = signal(1);
  const [el, dispose] = mount(() => h(ZoomControl, { value, onChange: (v) => value.set(v), levels: [1, 4], max: 8, label: "Yakınlaştır", format: (v) => `x${v}` }));
  const dial = el.querySelector("[role=slider]");
  assert.equal(dial.getAttribute("aria-label"), "Yakınlaştır");
  assert.equal(dial.getAttribute("aria-valuetext"), "x1");
  key(dial, "ArrowRight");
  assert.equal(value(), 1.1);
  key(dial, "End");
  assert.equal(value(), 8);
  key(dial, "Home");
  assert.equal(value(), 1);
  assert.ok(dial.querySelectorAll(".m-zoom-tick.is-major").length >= 2);
  dispose();
  const [el2, dispose2] = mount(() => h(ZoomControl, { value: 1, dial: false }));
  assert.equal(el2.querySelector("[role=slider]").hidden, true);
  dispose2();
});

test("pinchZoom: two fingers scale the zoom from where the pinch began", () => {
  const box = document.createElement("div"); document.body.appendChild(box);
  let z = 1;
  const stop = pinchZoom(box, { get: () => z, set: (v) => { z = v; }, min: 1, max: 4 });
  ptr(box, "pointerdown", 1, 100, 100);
  ptr(box, "pointerdown", 2, 200, 100);
  ptr(box, "pointermove", 2, 300, 100);
  assert.equal(z, 2);
  ptr(box, "pointermove", 2, 900, 100);
  assert.equal(z, 4, "clamped to max");
  ptr(box, "pointerup", 2, 900, 100);
  ptr(box, "pointermove", 1, 0, 0);
  assert.equal(z, 4, "one finger does nothing");
  stop();
  assert.match(formatZoom(2.5), /^2[.,]5×$/);
});
