import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { SpeedControl } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
// the digits follow the active locale ("1,25×" in Turkish): compare with a dot
const txt = (el) => el.textContent.replace(",", ".");
const type = (el, v) => { el.value = String(v); fire(el, "input"); };
const fakePlayer = (r = 1) => {
  const rate = signal(r), preservePitch = signal(true), calls = [];
  return { rate, preservePitch, calls, setRate: (x) => { calls.push(["rate", x]); rate.set(x); }, setPreservePitch: (on) => { calls.push(["pitch", on]); preservePitch.set(on); } };
};

test("SpeedControl: presets as a radio group, fine slider and −/+, both toggles; aria", () => {
  const { el } = mount(() => h(SpeedControl, { value: 1.25 }));
  const root = el.querySelector(".m-speed");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Speed");
  const radios = el.querySelectorAll("[role=radio]");
  assert.equal(radios.length, 6);
  assert.equal(txt(el.querySelector("[role=radio][aria-checked=true]")), "1.25×");
  const input = el.querySelector("input[type=range]");
  assert.equal(input.getAttribute("aria-valuetext").replace(",", "."), "1.25×");
  assert.equal(input.getAttribute("step"), "0.05");
  assert.equal(el.querySelectorAll("[role=switch]").length, 2);
  assert.equal(el.querySelector(".m-speed-down").getAttribute("aria-label"), "Slower");
});

test("SpeedControl: with a player: presets, −/+ and the slider call setRate; pitch toggle calls setPreservePitch", () => {
  const p = fakePlayer(1);
  const { el } = mount(() => h(SpeedControl, { player: p }));
  fire([...el.querySelectorAll("[role=radio]")].find((r) => txt(r) === "1.5×"), "click");
  assert.deepEqual(p.calls.at(-1), ["rate", 1.5]);
  fire(el.querySelector(".m-speed-up"), "click");
  assert.deepEqual(p.calls.at(-1), ["rate", 1.55]);
  assert.equal(el.querySelector("[role=radio][aria-checked=true]"), null, "no preset matches 1.55");
  type(el.querySelector("input[type=range]"), 0.8);
  assert.equal(p.rate(), 0.8);
  fire(el.querySelector(".m-speed-pitch [role=switch]"), "click");
  assert.deepEqual(p.calls.at(-1), ["pitch", false]);
  p.rate.set(2);
  assert.equal(txt(el.querySelector("[role=radio][aria-checked=true]")), "2×");
});

test("SpeedControl: < and > step through the presets; clamped to min / max; bind:value", () => {
  const v = signal(1);
  const { el } = mount(() => h(SpeedControl, { "bind:value": v, min: 0.5, max: 2 }));
  const root = el.querySelector(".m-speed");
  fire(root, "keydown", { key: ">" }); assert.equal(v(), 1.25);
  fire(root, "keydown", { key: ">" }); fire(root, "keydown", { key: ">" }); assert.equal(v(), 2);
  fire(root, "keydown", { key: ">" }); assert.equal(v(), 2);
  fire(root, "keydown", { key: "<" }); assert.equal(v(), 1.5);
  v.set(1.1);
  fire(root, "keydown", { key: "<" }); assert.equal(v(), 1);
  assert.equal(el.querySelector(".m-speed-up").disabled, false);
  v.set(2);
  assert.equal(el.querySelector(".m-speed-up").disabled, true);
});

test("SpeedControl: smart speed is emitted; parts can go; own texts and format", () => {
  const smart = [];
  const { el } = mount(() => [
    h(SpeedControl, { value: 1, onSmartSpeed: (on) => smart.push(on), labels: { smartSpeed: "Akıllı hız", smartHint: "Sessizlikleri atlar" }, format: (r) => `x${r}` }),
    h(SpeedControl, { value: 1, fine: false, pitchToggle: false, smartToggle: false, presets: [1, 2] }),
  ]);
  const [a, b] = el.querySelectorAll(".m-speed");
  fire(a.querySelector(".m-speed-smart [role=switch]"), "click");
  assert.deepEqual(smart, [true]);
  assert.match(a.querySelector(".m-speed-smart").textContent, /Akıllı hızSessizlikleri atlar/);
  assert.equal(a.querySelector("[role=radio][aria-checked=true]").textContent, "x1");
  assert.equal(b.querySelector("input[type=range]"), null);
  assert.equal(b.querySelectorAll("[role=switch]").length, 0);
  assert.equal(b.querySelectorAll("[role=radio]").length, 2);
});

test("SpeedControl: compact shows the rate on a button that opens the panel", async () => {
  const v = signal(1.25);
  const { el } = mount(() => h(SpeedControl, { "bind:value": v, compact: true }));
  const btn = el.querySelector(".m-speed-trigger");
  assert.equal(txt(btn), "1.25×");
  assert.equal(btn.getAttribute("aria-label").replace(",", "."), "Speed: 1.25×");
  assert.equal(btn.getAttribute("aria-haspopup"), "dialog");
  assert.equal(el.querySelector("[role=radio]"), null);
  fire(btn, "click");
  await Promise.resolve();
  const pop = document.querySelector(".m-speed-pop");
  assert.ok(pop.querySelector("[role=radiogroup]"));
  fire(pop, "keydown", { key: ">" });
  assert.equal(v(), 1.5);
  assert.equal(txt(btn), "1.5×");
});

test("SpeedControl: disabled changes nothing", () => {
  const v = signal(1);
  const { el } = mount(() => h(SpeedControl, { "bind:value": v, disabled: true }));
  fire(el.querySelector(".m-speed"), "keydown", { key: ">" });
  fire(el.querySelector(".m-speed-up"), "click");
  assert.equal(v(), 1);
});
