import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { AdjustSlider, formatAdjust } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => el.dispatchEvent(new globalThis.Event(type, { bubbles: true, cancelable: true, ...init }));
const key = (el, type, k) => el.dispatchEvent(new globalThis.KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));

test("formatAdjust: signed, decimals from the step, unit spacing", () => {
  assert.equal(formatAdjust(12, { signed: true }), "+12");
  assert.equal(formatAdjust(-0.5, { step: 0.01, unit: "EV", signed: true, locale: "en" }), "−0.50 EV");
  assert.equal(formatAdjust(0, { step: 0.01, signed: true, locale: "en" }), "0.00");
  assert.equal(formatAdjust(35, { unit: "%" }), "35%");
  assert.equal(formatAdjust(5500, { unit: "K" }), "5500 K");
  assert.equal(formatAdjust(0.5, { step: 0.1, unit: "EV", signed: true, locale: "tr" }), "+0,5 EV");
});

test("AdjustSlider: labelled range, signed value text, valuetext, centred fill and neutral notch", () => {
  const v = signal(0.5);
  const { el, dispose } = mount(() => h(AdjustSlider, { label: "Exposure", "bind:value": v, min: -5, max: 5, step: 0.01, unit: "EV" }));
  const input = el.querySelector("input[type=range]");
  assert.equal(input.getAttribute("min"), "-5");
  assert.equal(input.getAttribute("max"), "5");
  assert.equal(input.getAttribute("step"), "0.01");
  assert.equal(el.querySelector("label.m-adj-label").getAttribute("for"), input.id);
  assert.equal(el.querySelector(".m-adj-value").textContent, "+0.50 EV");
  assert.equal(input.getAttribute("aria-valuetext"), "+0.50 EV");
  const root = el.querySelector(".m-adj");
  assert.ok(root.classList.contains("is-centered") && root.classList.contains("is-changed"));
  // the fill starts at the neutral point (the middle) and covers 5 % of the run
  assert.match(el.querySelector(".m-adj-fill").style.getPropertyValue("transform"), /translateX\(50\.000%\) scaleX\(0\.0500\)/);
  assert.equal(el.querySelector(".m-adj-tick").style.getPropertyValue("left"), "50.000%");
  v.set(-1);
  assert.equal(el.querySelector(".m-adj-value").textContent, "−1.00 EV");
  assert.match(el.querySelector(".m-adj-fill").style.getPropertyValue("transform"), /translateX\(40\.000%\) scaleX\(0\.1000\)/);
  dispose();
});

test("AdjustSlider: onChange on every move, onCommit once when the move ends (release, key up)", () => {
  const changes = [], commits = [];
  const { el, dispose } = mount(() => h(AdjustSlider, { label: "Contrast", value: 0, onChange: (x) => changes.push(x), onCommit: (x) => commits.push(x) }));
  const input = el.querySelector("input[type=range]");
  const root = el.querySelector(".m-adj");
  fire(input, "pointerdown");
  assert.ok(root.classList.contains("is-dragging"));
  for (const x of ["5", "12", "20"]) { input.value = x; fire(input, "input"); }
  assert.deepEqual(changes, [5, 12, 20]);
  assert.deepEqual(commits, [], "no commit while dragging");
  fire(input, "pointerup");
  fire(input, "change");
  assert.deepEqual(commits, [20], "one commit on release (the change event does not repeat it)");
  assert.ok(!root.classList.contains("is-dragging"));
  // keys: the browser fires change on every step; the commit waits for the key to come up
  key(input, "keydown", "ArrowRight");
  input.value = "21"; fire(input, "input"); fire(input, "change");
  key(input, "keydown", "ArrowRight");
  input.value = "22"; fire(input, "input"); fire(input, "change");
  assert.deepEqual(commits, [20]);
  key(input, "keyup", "ArrowRight");
  assert.deepEqual(commits, [20, 22]);
  dispose();
});

test("AdjustSlider: Delete, double-click and the reset button go back to the default", () => {
  const v = signal(30), commits = [];
  const { el, dispose } = mount(() => h(AdjustSlider, { label: "Clarity", "bind:value": v, default: 10, onCommit: (x) => commits.push(x), motion: false }));
  const input = el.querySelector("input[type=range]");
  key(input, "keydown", "Delete");
  assert.equal(v(), 10);
  assert.deepEqual(commits, [10]);
  const btn = el.querySelector(".m-adj-reset");
  assert.equal(btn.getAttribute("aria-label"), "Reset Clarity");
  assert.equal(btn.disabled, true, "nothing to reset at the default");
  v.set(-40);
  assert.equal(btn.disabled, false);
  btn.click();
  assert.equal(v(), 10);
  v.set(55);
  fire(el.querySelector(".m-slider-rail"), "dblclick");
  assert.equal(v(), 10);
  v.set(55);
  fire(el.querySelector(".m-adj-label"), "dblclick");
  assert.equal(v(), 10);
  dispose();
});

test("AdjustSlider: locked, gradients, parts off, own texts, own format, not centred", () => {
  const v = signal(40);
  const { el, dispose } = mount(() => [
    h(AdjustSlider, { label: "Temp", "bind:value": v, readonly: true, gradient: "temperature", labels: { reset: "Back" } }),
    h(AdjustSlider, { label: "Hidden", value: 3, parts: ["value"], gradient: ["red", "blue"], format: (x) => `${x} pts`, class: "mine" }),
    h(AdjustSlider, { label: "Vignette", value: 20, min: 0, max: 100, parts: false }),
  ]);
  const [a, b, c] = el.querySelectorAll(".m-adj");
  assert.ok(a.classList.contains("m-adj-g-temperature") && a.classList.contains("has-gradient"));
  const ai = a.querySelector("input");
  assert.equal(ai.disabled, true);
  key(ai, "keydown", "Delete");
  assert.equal(v(), 40, "a locked slider does not reset");
  assert.equal(a.querySelector(".m-adj-reset").getAttribute("aria-label"), "Back");
  assert.ok(b.classList.contains("mine"));
  assert.equal(b.querySelector("label"), null);
  assert.equal(b.querySelector(".m-adj-reset"), null);
  assert.equal(b.querySelector("input").getAttribute("aria-label"), "Hidden", "the label still names the slider");
  assert.equal(b.querySelector(".m-adj-value").textContent, "3 pts");
  assert.equal(b.querySelector("input").getAttribute("aria-valuetext"), "3 pts");
  assert.equal(b.querySelector(".m-adj-paint").style.getPropertyValue("--m-adj-grad"), "linear-gradient(to right, red, blue)");
  assert.equal(c.querySelector(".m-adj-head"), null);
  assert.ok(!c.classList.contains("is-centered"), "neutral at the start: filled from the start");
  assert.match(c.querySelector(".m-adj-fill").style.getPropertyValue("transform"), /translateX\(0\.000%\) scaleX\(0\.2000\)/);
  dispose();
});
