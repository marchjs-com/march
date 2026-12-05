import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { HoldButton } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const { setHapticDriver } = await import("../../../behaviors/haptic/index.ts");
locale.set("en");
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (type, k) => new globalThis.KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
const ptr = (type) => { const e = new globalThis.Event(type, { bubbles: true, cancelable: true }); e.pointerType = "touch"; e.button = 0; return e; };

test("HoldButton: a real button named by its label, described by the hint; holding Space fills, confirms, haptic, then done", async () => {
  setReducedMotion(true); // the progress still plays (essential)
  const haptics = [];
  setHapticDriver((kind) => haptics.push(kind));
  let confirmed = 0;
  const m = mount(() => h(HoldButton, { duration: 40, tone: "danger", onConfirm: () => { confirmed++; }, resetAfter: false }, "Hold to delete"));
  const btn = m.el.querySelector("button");
  assert.ok(btn.classList.contains("m-hold") && btn.classList.contains("m-hold-fill"));
  assert.equal(btn.getAttribute("data-m-color"), "danger");
  assert.ok(btn.textContent.includes("Hold to delete"));
  assert.equal(document.getElementById(btn.getAttribute("aria-describedby")).textContent, "Press and hold to confirm");
  btn.dispatchEvent(key("keydown", " "));
  await wait(5);
  assert.ok(btn.classList.contains("is-holding"));
  assert.ok(btn.textContent.includes("Keep holding…"));
  await wait(150);
  assert.equal(confirmed, 1, "the hold completed");
  assert.deepEqual(haptics, ["success"]);
  assert.ok(btn.classList.contains("is-done"));
  assert.ok(btn.textContent.includes("Done"));
  assert.ok(m.el.querySelector(".m-hold-check"), "the check replaces the icon");
  btn.dispatchEvent(key("keyup", " "));
  m.dispose();
  setHapticDriver(null);
  setReducedMotion(null);
});

test("HoldButton: letting go early cancels, springs back and shows the hint; onCancel gets the progress", async () => {
  setReducedMotion(true);
  const log = [];
  const m = mount(() => h(HoldButton, { duration: 400, onConfirm: () => log.push("confirm"), onCancel: (p) => log.push(p > 0 && p < 1 ? "cancel" : `bad ${p}`), haptic: false }));
  const btn = m.el.querySelector("button");
  assert.ok(btn.textContent.includes("Hold to confirm"), "default label");
  btn.dispatchEvent(ptr("pointerdown"));
  await wait(60);
  btn.dispatchEvent(ptr("pointerup"));
  assert.deepEqual(log, ["cancel"]);
  assert.ok(btn.textContent.includes("Press and hold to confirm"), "the hint after a short press");
  await wait(10);
  assert.equal(m.el.querySelector(".m-hold-sweep").style.getPropertyValue("transform"), "scaleX(0.0000)", "reduced motion: back at once");
  m.dispose();
  setReducedMotion(null);
});

test("HoldButton: a rejected promise shows the error and a retry; own labels; the ring look; reset key", async () => {
  setReducedMotion(true);
  const again = signal(0);
  let fail = true;
  const m = mount(() => [
    h(HoldButton, { duration: 20, haptic: false, onConfirm: () => (fail ? Promise.reject(new Error("Offline")) : Promise.resolve()), reset: () => again(),
      labels: { holding: "Bırakma…", error: (e) => `Hata: ${e.message}`, done: "Silindi" } }, "Sil"),
    h(HoldButton, { variant: "ring", icon: "x", labels: { label: "Hold to send" }, motion: false }),
  ]);
  const [a, b] = m.el.querySelectorAll("button");
  a.dispatchEvent(key("keydown", "Enter"));
  await wait(5);
  assert.ok(a.textContent.includes("Bırakma…"));
  await wait(120);
  assert.ok(a.classList.contains("is-error"));
  assert.ok(a.textContent.includes("Hata: Offline"));
  assert.ok(m.el.querySelector("[aria-live]").textContent.includes("Offline"), "the error is announced");
  a.dispatchEvent(key("keyup", "Enter"));
  fail = false;
  a.dispatchEvent(key("keydown", "Enter"));
  await wait(120);
  assert.ok(a.textContent.includes("Silindi"), "retry succeeded");
  again.set(1);
  await wait(0);
  assert.ok(a.classList.contains("is-idle"), "reset key puts it back");
  assert.ok(b.classList.contains("m-hold-ring") && b.classList.contains("m-icon-btn"));
  assert.equal(b.getAttribute("aria-label"), "Hold to send");
  assert.ok(b.querySelector(".m-hold-arc"));
  m.dispose();
  setReducedMotion(null);
});

test("HoldButton: own motion gets the release and done phases; disabled does nothing", async () => {
  const phases = [];
  let confirmed = 0;
  const m = mount(() => [
    h(HoldButton, { duration: 20, haptic: false, motion: (el, phase) => { phases.push(phase); }, onConfirm: () => {} }, "A"),
    h(HoldButton, { duration: 20, disabled: true, onConfirm: () => { confirmed++; } }, "B"),
  ]);
  const [a, b] = m.el.querySelectorAll("button");
  a.dispatchEvent(ptr("pointerdown"));
  await wait(2);
  a.dispatchEvent(ptr("pointerleave"));
  a.dispatchEvent(ptr("pointerdown"));
  await wait(120);
  assert.deepEqual(phases, ["release", "done"]);
  b.dispatchEvent(key("keydown", " "));
  await wait(60);
  assert.equal(confirmed, 0);
  assert.ok(b.disabled);
  m.dispose();
});
