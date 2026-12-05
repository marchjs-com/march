import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SpiritLevel } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k }); el.dispatchEvent(e); };

test("SpiritLevel: values place the bubble on the high side; level snaps, says so and calls onLevel", async () => {
  const roll = signal(5), pitch = signal(-3), log = [];
  const m = mount(() => h(SpiritLevel, { get roll() { return roll(); }, get pitch() { return pitch(); }, range: 10, onLevel: (v) => log.push(v) }));
  await tick(300);
  const bubble = m.el.querySelector(".m-spirit-bubble"), face = m.el.querySelector("[role=img]");
  assert.equal(bubble.style.getPropertyValue("--m-spirit-x"), "-0.5", "right side lower: the bubble goes left");
  assert.equal(bubble.style.getPropertyValue("--m-spirit-y"), "0.3");
  assert.equal(face.getAttribute("aria-label"), "Tilted 5.0° side to side, -3.0° front to back");
  assert.equal(m.el.querySelector(".m-spirit-read").textContent, "5.0° · -3.0°");
  roll.set(0.4); pitch.set(-0.2);
  await tick(300);
  assert.ok(m.el.querySelector(".m-spirit").classList.contains("is-level"));
  assert.equal(bubble.style.getPropertyValue("--m-spirit-x"), "0");
  assert.equal(face.getAttribute("aria-label"), "Level");
  assert.deepEqual(log, [true]);
  m.dispose();
});

test("SpiritLevel: the bar moves on one axis; the demo takes the keys and Home levels it", async () => {
  const m = mount(() => h(SpiritLevel, { variant: "bar", source: "demo", range: 10 }));
  const face = m.el.querySelector(".m-spirit-face");
  assert.ok(m.el.querySelector(".m-spirit").classList.contains("is-bar"));
  assert.equal(face.getAttribute("tabindex"), "0");
  for (let i = 0; i < 6; i++) key(face, "ArrowRight");
  await tick(300);
  assert.equal(m.el.querySelector(".m-spirit-read").textContent, "-3.0°");
  assert.equal(m.el.querySelector(".m-spirit-bubble").style.getPropertyValue("--m-spirit-y"), "0");
  key(face, "Home");
  await tick(300);
  assert.equal(m.el.querySelector(".m-spirit-read").textContent, "Level");
  m.dispose();
});

test("SpiritLevel: device source on a page that does not allow motion sensors says why and offers the demo", async () => {
  globalThis.DeviceOrientationEvent ??= class {};
  document.permissionsPolicy = { allowsFeature: (f) => f !== "accelerometer" && f !== "gyroscope" };
  const m = mount(() => h(SpiritLevel, { source: "device" }));
  await tick(5);
  const panel = m.el.querySelector(".m-sensor");
  assert.equal(panel.hidden, false);
  assert.ok(panel.textContent.includes("This page does not allow the motion sensors"));
  [...panel.querySelectorAll("button")].find((b) => b.textContent === "Use the demo").click();
  await tick(5);
  assert.ok(m.el.querySelector(".m-spirit").classList.contains("is-demo"));
  assert.equal(m.el.querySelector(".m-sensor").hidden, true);
  delete document.permissionsPolicy;
  m.dispose();
});
