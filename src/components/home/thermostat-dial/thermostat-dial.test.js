import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ThermostatDial, thermostatAction } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

test("thermostatAction: heating, cooling, holding, off", () => {
  assert.equal(thermostatAction("heat", 22, 20), "heating");
  assert.equal(thermostatAction("heat", 22, 23), "holding");
  assert.equal(thermostatAction("cool", 22, 25), "cooling");
  assert.equal(thermostatAction("auto", 22, 22.1), "holding");
  assert.equal(thermostatAction("off", 22, 10), "off");
});

test("ThermostatDial: keys and buttons move the target in half degrees; the status says the action", async () => {
  const target = signal(21), commits = [];
  const m = mount(() => h(ThermostatDial, { current: 19, get value() { return target(); }, setValue: (v) => target.set(v), onCommit: (s) => commits.push(s.value) }));
  await tick();
  const dial = m.el.querySelector("[role=slider]");
  assert.equal(dial.getAttribute("aria-valuetext"), "21.0°, Now 19.0°");
  assert.match(m.el.querySelector(".m-tdial-status").textContent, /Heating to 21\.0°/);
  key(dial, "ArrowUp");
  assert.equal(target(), 21.5);
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Cooler").click();
  assert.equal(target(), 21);
  key(dial, "End");
  assert.equal(target(), 30);
  assert.deepEqual(commits, [21.5, 21, 30]);
  assert.ok(m.el.querySelector(".m-gauge"), "drawn on the Gauge");
  m.dispose();
});

test("ThermostatDial: off disables the dial; cooling tints blue", async () => {
  const mode = signal("cool");
  const m = mount(() => h(ThermostatDial, { value: 22, current: 26, get mode() { return mode(); }, setMode: (v) => mode.set(v) }));
  await tick();
  assert.ok(m.el.querySelector(".m-tdial").classList.contains("is-cooling"));
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Off").click();
  await tick();
  assert.equal(mode(), "off");
  assert.equal(m.el.querySelector("[role=slider]").getAttribute("aria-disabled"), "true");
  assert.match(m.el.querySelector(".m-tdial-status").textContent, /Off/);
  m.dispose();
});
