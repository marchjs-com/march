import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { DeviceCompass, turnTo } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k }); el.dispatchEvent(e); };

test("turnTo: the shortest way round", () => {
  assert.equal(turnTo(350, 10), 20);
  assert.equal(turnTo(10, 350), -20);
  assert.equal(turnTo(0, 180), 180);
});

test("DeviceCompass: a heading and a bearing guide you; on course says so; onHeading", async () => {
  const heading = signal(100), seen = [];
  const m = mount(() => h(DeviceCompass, { get heading() { return heading(); }, bearing: 152, onHeading: (x) => seen.push(x) }));
  await tick();
  assert.ok(m.el.querySelector(".m-compass-dial, .m-gauge"), "Compass draws the dial");
  const guide = m.el.querySelector(".m-dcompass-guide");
  assert.equal(guide.textContent, "Turn 50° right");
  heading.set(200);
  await tick();
  assert.equal(guide.textContent, "Turn 50° left");
  heading.set(150);
  await tick();
  assert.equal(guide.textContent, "On course");
  assert.ok(guide.classList.contains("is-on"));
  assert.deepEqual(seen, [100, 200, 150]);
  m.dispose();
});

test("DeviceCompass: the demo turns with the arrow keys and Home; no bearing, no guide", async () => {
  const seen = [];
  const m = mount(() => h(DeviceCompass, { source: "demo", onHeading: (x) => seen.push(Math.round(x)) }));
  const dial = m.el.querySelector(".m-dcompass-dial");
  assert.equal(dial.getAttribute("tabindex"), "0");
  assert.equal(m.el.querySelector(".m-dcompass-guide").hidden, true);
  key(dial, "PageUp");
  key(dial, "ArrowRight");
  await tick();
  assert.equal(seen.at(-1), 47);
  key(dial, "ArrowLeft"); key(dial, "ArrowLeft");
  await tick();
  assert.equal(seen.at(-1), 43);
  key(dial, "Home");
  await tick();
  assert.equal(seen.at(-1), 0);
  assert.ok(m.el.querySelector(".m-dcompass-hint"));
  m.dispose();
});
