import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SlideToConfirm } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const { setHapticDriver } = await import("../../../behaviors/haptic/index.ts");
locale.set("en");
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k, init = {}) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
const ptr = (type, x) => { const e = new globalThis.Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: 10, pointerId: 1, pointerType: "mouse", button: 0 }); return e; };
// a 300 px track with a 40 px thumb: 260 px of travel
const sized = (root) => { root.getBoundingClientRect = () => ({ width: 300, height: 48 }); root.querySelector(".m-slide-thumb").getBoundingClientRect = () => ({ width: 40, height: 40 }); };
const p = (root) => Number(root.style.getPropertyValue("--m-slide-p"));

test("SlideToConfirm: a slider thumb named by the label; dragging past the threshold confirms with a haptic, then done", async () => {
  setReducedMotion(true);
  const haptics = [];
  setHapticDriver((k) => haptics.push(k));
  let confirmed = 0;
  const m = mount(() => h(SlideToConfirm, { tone: "danger", onConfirm: () => { confirmed++; } }));
  const root = m.el.querySelector(".m-slide"), thumb = root.querySelector(".m-slide-thumb");
  sized(root);
  assert.equal(root.getAttribute("data-m-color"), "danger");
  assert.equal(thumb.getAttribute("role"), "slider");
  assert.equal(thumb.getAttribute("aria-label"), "Slide to confirm");
  assert.equal(thumb.getAttribute("aria-valuetext"), "Not confirmed");
  assert.equal(root.querySelector(".m-slide-text").textContent, "Slide to confirm");
  thumb.dispatchEvent(ptr("pointerdown", 0));
  document.dispatchEvent(ptr("pointermove", 130));
  assert.equal(p(root), 0.5, "half way");
  assert.ok(root.classList.contains("is-dragging"));
  document.dispatchEvent(ptr("pointermove", 250));
  document.dispatchEvent(ptr("pointerup", 250));
  await wait(5);
  assert.equal(confirmed, 1);
  assert.deepEqual(haptics, ["success"]);
  assert.ok(root.classList.contains("is-done"));
  assert.equal(p(root), 1);
  assert.equal(root.querySelector(".m-slide-text").textContent, "Done");
  assert.ok(root.querySelector(".m-slide-check"));
  m.dispose();
  setHapticDriver(null);
  setReducedMotion(null);
});

test("SlideToConfirm: let go below the threshold springs back and calls onCancel; Escape cancels a drag", async () => {
  setReducedMotion(true);
  const log = [];
  const m = mount(() => h(SlideToConfirm, { haptic: false, onConfirm: () => log.push("confirm"), onCancel: (got) => log.push(`cancel ${got.toFixed(1)}`) }));
  const root = m.el.querySelector(".m-slide"), thumb = root.querySelector(".m-slide-thumb");
  sized(root);
  thumb.dispatchEvent(ptr("pointerdown", 0));
  document.dispatchEvent(ptr("pointermove", 104));
  document.dispatchEvent(ptr("pointerup", 104));
  await wait(5);
  assert.equal(p(root), 0, "back to the start");
  thumb.dispatchEvent(ptr("pointerdown", 0));
  document.dispatchEvent(ptr("pointermove", 255));
  document.dispatchEvent(key("Escape"));
  await wait(5);
  assert.equal(p(root), 0);
  assert.deepEqual(log, ["cancel 0.4", "cancel 1.0"]);
  m.dispose();
  setReducedMotion(null);
});

test("SlideToConfirm: keyboard arrows / End / Enter (RTL mirrored), the screen-reader button, an error then retry, reset", async () => {
  setReducedMotion(true);
  let fail = true, calls = 0;
  const again = signal(0);
  const m = mount(() => h("div", { dir: "rtl" }, h(SlideToConfirm, { haptic: false, reset: () => again(),
    onConfirm: () => { calls++; return fail ? Promise.reject(new Error("No network")) : Promise.resolve(); },
    labels: { label: "Ödemek için kaydır", error: (e) => `Hata: ${e.message}`, button: "Şimdi öde" } })));
  const root = m.el.querySelector(".m-slide"), thumb = root.querySelector(".m-slide-thumb");
  thumb.dispatchEvent(key("ArrowLeft"));
  assert.equal(thumb.getAttribute("aria-valuenow"), "10", "RTL: left moves forward");
  thumb.dispatchEvent(key("ArrowRight"));
  assert.equal(thumb.getAttribute("aria-valuenow"), "0");
  thumb.dispatchEvent(key("Enter"));
  assert.equal(calls, 0, "Enter does nothing before the end");
  thumb.dispatchEvent(key("End"));
  assert.equal(thumb.getAttribute("aria-valuetext"), "Ready: press Enter");
  thumb.dispatchEvent(key("Enter"));
  await wait(5);
  assert.equal(calls, 1);
  assert.ok(root.classList.contains("is-error"));
  assert.equal(root.querySelector(".m-slide-text").textContent, "Hata: No network");
  assert.ok(root.querySelector("[aria-live]").textContent.includes("No network"));
  assert.equal(p(root), 0, "the thumb comes back for another try");
  fail = false;
  const alt = [...root.querySelectorAll("button")].find((b) => b.textContent.includes("Şimdi öde"));
  alt.click();
  await wait(5);
  assert.equal(calls, 2);
  assert.ok(root.classList.contains("is-done"));
  assert.equal(thumb.getAttribute("aria-disabled"), "true");
  again.set(1);
  await wait(0);
  assert.ok(root.classList.contains("is-idle"));
  assert.equal(p(root), 0);
  m.dispose();
  setReducedMotion(null);
});

test("SlideToConfirm: own motion phases; disabled ignores keys", async () => {
  const phases = [];
  const m = mount(() => [
    h(SlideToConfirm, { haptic: false, motion: (thumb, phase) => { phases.push(phase); }, onConfirm: () => {} }),
    h(SlideToConfirm, { disabled: true, onConfirm: () => phases.push("bad") }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-slide");
  const ta = a.querySelector(".m-slide-thumb"), tb = b.querySelector(".m-slide-thumb");
  ta.dispatchEvent(key("ArrowRight"));
  ta.dispatchEvent(new globalThis.Event("blur"));
  ta.dispatchEvent(key("End"));
  ta.dispatchEvent(key("Enter"));
  await wait(5);
  assert.deepEqual(phases, ["release", "done"]);
  assert.equal(tb.getAttribute("tabindex"), null);
  tb.dispatchEvent(key("End"));
  assert.equal(tb.getAttribute("aria-valuenow"), "0");
  assert.ok(b.classList.contains("is-disabled"));
  m.dispose();
});
